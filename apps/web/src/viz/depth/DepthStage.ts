/**
 * The flower in depth (ADR-0016): real petals under lacquer, lit by a panorama of the scene's sky,
 * standing in fog over a polished floor. It paints onto the same 2D canvas as the flat flower, over
 * the scene already drawn there, so the page, the picture and the video can all use it.
 *
 * Nothing here reads a clock or a random number: the same frame always gives the same picture.
 */

import {
  FLOWER_FONT,
  flowerMoment,
  paintFriends,
  paintNoteShapes,
  SCENES,
  STILL_CLOCK,
  type FlowerPalette,
  type Portrait,
  type SceneId,
  type SceneMoment,
} from '@swara/core';
import { MAP_HEIGHT, MAP_WIDTH, petalMap } from './maps.js';
import {
  BEAD_VS,
  FINAL_FS,
  FOG_FS,
  OCCLUSION_FS,
  PETAL_VS,
  SCREEN_VS,
  SKY_FS,
  SOLID_FS,
  SPARK_FS,
  SPARK_VS,
} from './shaders.js';

export interface DepthFrame {
  readonly scene: SceneId;
  readonly portrait: Portrait;
  readonly palette: FlowerPalette;
  /** Size of the picture, and the flower's centre and radius, in the canvas's own drawing units. */
  readonly w: number;
  readonly h: number;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly moment?: SceneMoment;
  /** Seconds into the tune; Infinity (the default) is full bloom. */
  readonly t?: number;
  /** False for a plain flower: no friends, note shapes or floor. */
  readonly garden?: boolean;
  /** Share of full sharpness: below 1 for moving pictures on devices that cannot keep up. */
  readonly sharpness?: number;
}

const PROGRAMS = {
  sky: [SCREEN_VS, SKY_FS],
  petal: [PETAL_VS, SOLID_FS],
  bead: [BEAD_VS, SOLID_FS],
  spark: [SPARK_VS, SPARK_FS],
  occlusion: [SCREEN_VS, OCCLUSION_FS],
  fog: [SCREEN_VS, FOG_FS],
  final: [SCREEN_VS, FINAL_FS],
} as const;
type ProgramName = keyof typeof PROGRAMS;
const ATTRIBUTES = ['aGrid', 'aShape', 'aPast', 'aColor', 'aInner', 'aLast'] as const;
/** Numbers for each instance: four groups of four, then `aLast`. */
const STRIDE = 18;

/** Petal outline widths and marks, by `PortraitRing.shape`, as the flat painter draws them. */
const WIDTHS = [0.8, 0.55, 1, 0.75] as const;
const TAU = Math.PI * 2;
/** Seconds the imaginary shutter stays open: how long a smear a moving petal leaves. */
const SHUTTER = 0.045;
const SPARK_LIFE = 1.5;
const SPARKS_PER_NOTE = 16;
const MOTES = 34;
const SUN = [-0.498, 0.632, 0.594] as const;

type Rgb = readonly [number, number, number];
function rgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** A fixed number from 0 to 1 for item `i` of a group. */
function fixed(i: number, group: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(group + 11, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** The flower turns a little as it plays, which slides the light over its lacquer. */
function lean(t: number): readonly [number, number] {
  if (!Number.isFinite(t) || t <= 0) return [0, 0];
  return [0.09 * Math.sin(t * 1.1), 0.17 * Math.sin(t * 0.8)];
}

interface Mesh {
  readonly vao: WebGLVertexArrayObject;
  readonly instances: WebGLBuffer;
  readonly indices: number;
}
interface Target {
  readonly fbo: WebGLFramebuffer;
  readonly tex: WebGLTexture;
  readonly w: number;
  readonly h: number;
}
interface Targets {
  readonly w: number;
  readonly h: number;
  readonly many: WebGLFramebuffer;
  readonly color: Target;
  readonly aux: Target;
  readonly mirror: Target;
  readonly shade: Target;
  readonly fog: Target;
  readonly buffers: readonly WebGLRenderbuffer[];
}
interface Kit {
  readonly programs: Readonly<Record<ProgramName, WebGLProgram>>;
  readonly petals: Mesh;
  readonly beads: Mesh;
  readonly sparks: Mesh;
  readonly empty: WebGLVertexArrayObject;
  readonly map: WebGLTexture;
  readonly back: WebGLTexture;
  readonly over: WebGLTexture;
  readonly sky: Target;
}

/** A flat grid of `columns` by `rows` cells, as corner positions and triangles. */
function grid(
  columns: number,
  rows: number,
  place: (u: number, v: number) => readonly [number, number],
): { points: Float32Array<ArrayBuffer>; indices: Uint16Array<ArrayBuffer> } {
  const points: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      points.push(...place(i / columns, j / rows));
      if (i === columns || j === rows) continue;
      const a = j * (columns + 1) + i;
      const b = a + columns + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return { points: new Float32Array(points), indices: new Uint16Array(indices) };
}

/** Whether this device can draw the flower in depth. `gentle` also turns down slow software drawing. */
export function openContext(gentle: boolean): WebGL2RenderingContext | null {
  const gl = document.createElement('canvas').getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    failIfMajorPerformanceCaveat: gentle,
    powerPreference: 'low-power',
  });
  if (!gl) return null;
  const floats =
    gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float');
  return floats ? gl : null;
}

export class DepthStage {
  readonly #gl: WebGL2RenderingContext;
  readonly #overlay = document.createElement('canvas');
  readonly #places = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  readonly #watchers = new Set<() => void>();
  #kit: Kit | null = null;
  #targets: Targets | null = null;
  #skyOf: SceneId | null = null;
  /** Counts losses of the chip, so that a build begun before one knows that it is stale. */
  #losses = 0;
  /** The chip has no room for the buffers: stay flat instead of asking again at every frame. */
  #full = false;

  private constructor(gl: WebGL2RenderingContext) {
    this.#gl = gl;
    gl.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault(); // allows the browser to give it back
      this.#losses++;
      this.#full = false;
      this.#kit = null;
      this.#targets = null;
      this.#skyOf = null;
      this.#places.clear();
      this.#watchers.forEach((redraw) => redraw());
    });
    gl.canvas.addEventListener('webglcontextrestored', () => {
      void this.#build().then(
        () => this.#watchers.forEach((redraw) => redraw()),
        () => this.#release(), // stays flat
      );
    });
  }

  static async open(gentle: boolean): Promise<DepthStage | null> {
    const gl = openContext(gentle);
    if (!gl) return null;
    const stage = new DepthStage(gl);
    try {
      // If the chip is lost meanwhile, the stage paints nothing until it returns.
      await stage.#build();
    } catch (error) {
      stage.#release();
      throw error;
    }
    return stage;
  }

  /** Give back everything the context holds, finished or not. */
  #release(): void {
    this.#gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  /** Call `redraw` when the graphics chip is lost or returns. The result stops it. */
  watch(redraw: () => void): () => void {
    this.#watchers.add(redraw);
    return () => void this.#watchers.delete(redraw);
  }

  async #build(): Promise<void> {
    const gl = this.#gl;
    const losses = this.#losses;
    const stale = (): boolean => gl.isContextLost() || this.#losses !== losses;
    gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('EXT_color_buffer_half_float');
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const names = Object.keys(PROGRAMS) as ProgramName[];
    const made = names.map((name) => {
      const program = gl.createProgram();
      const shaders = PROGRAMS[name].map((source, i) => {
        const shader = gl.createShader(i === 0 ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER);
        if (!shader) throw new Error('depth: no shader');
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        return shader;
      });
      ATTRIBUTES.forEach((attribute, i) => gl.bindAttribLocation(program, i, attribute));
      gl.linkProgram(program);
      return { name, program, shaders };
    });
    // Let the driver compile in the background, so the page never freezes for it.
    if (parallel) {
      const done = (): boolean =>
        made.every(({ program }) =>
          Boolean(gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)),
        );
      while (!stale() && !done()) {
        await new Promise((resolve) => setTimeout(resolve, 16));
      }
    }
    if (stale()) return;
    for (const { name, program, shaders } of made) {
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        if (stale()) return;
        const logs = shaders.map((s) => gl.getShaderInfoLog(s) ?? '').join('');
        throw new Error(`depth: ${name}: ${logs}${gl.getProgramInfoLog(program) ?? ''}`);
      }
      shaders.forEach((shader) => gl.deleteShader(shader));
    }
    const programs = Object.fromEntries(made.map((m) => [m.name, m.program])) as Record<
      ProgramName,
      WebGLProgram
    >;

    const map = this.#texture(gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      MAP_WIDTH,
      MAP_HEIGHT,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      petalMap(),
    );
    gl.generateMipmap(gl.TEXTURE_2D);

    const kit: Kit = {
      programs,
      petals: this.#mesh(grid(14, 8, (u, v) => [u, v * 2 - 1])),
      beads: this.#mesh(grid(18, 5, (u, v) => [Math.cos(u * TAU) * v, Math.sin(u * TAU) * v])),
      sparks: this.#mesh(grid(1, 1, (u, v) => [u * 2 - 1, v * 2 - 1])),
      empty: gl.createVertexArray(),
      map,
      back: this.#texture(gl.LINEAR),
      over: this.#texture(gl.LINEAR),
      sky: this.#target(256, 128, gl.RGBA16F, gl.LINEAR_MIPMAP_LINEAR),
    };
    if (stale()) return;
    if (!this.#complete([kit.sky.fbo])) throw new Error('depth: no room for the sky');
    this.#kit = kit;
  }

  #mesh(shape: ReturnType<typeof grid>): Mesh {
    const gl = this.#gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, shape.points, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, shape.indices, gl.STATIC_DRAW);
    const instances = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    for (let i = 1; i < ATTRIBUTES.length; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, i === 5 ? 2 : 4, gl.FLOAT, false, STRIDE * 4, (i - 1) * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    return { vao, instances, indices: shape.indices.length };
  }

  #texture(min: number): WebGLTexture {
    const gl = this.#gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  #target(w: number, h: number, format: number, min: number = this.#gl.LINEAR): Target {
    const gl = this.#gl;
    const tex = this.#texture(min);
    const levels = min === gl.LINEAR ? 1 : Math.floor(Math.log2(Math.max(w, h))) + 1;
    gl.texStorage2D(gl.TEXTURE_2D, levels, format, w, h);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { fbo, tex, w, h };
  }

  #complete(buffers: readonly WebGLFramebuffer[]): boolean {
    const gl = this.#gl;
    const whole = buffers.every((fbo) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    });
    return whole && gl.getError() !== gl.OUT_OF_MEMORY;
  }

  #discard(old: Targets): void {
    const gl = this.#gl;
    for (const { fbo, tex } of [old.color, old.aux, old.mirror, old.shade, old.fog]) {
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(tex);
    }
    gl.deleteFramebuffer(old.many);
    old.buffers.forEach((buffer) => gl.deleteRenderbuffer(buffer));
  }

  /** The most samples, up to four, that the colour and depth formats both offer. */
  #samples(): number {
    const gl = this.#gl;
    const [color, depth] = [gl.RGBA16F, gl.DEPTH_COMPONENT24].map((format) =>
      Array.from(
        (gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) ?? []) as Int32Array,
      ),
    ) as [number[], number[]];
    return Math.max(0, ...color.filter((n) => n <= 4 && depth.includes(n)));
  }

  /** Buffers for a picture of this size, kept until the size changes. Null when there is no room. */
  #sized(w: number, h: number): Targets | null {
    const old = this.#targets;
    if (old?.w === w && old.h === h) return old;
    const gl = this.#gl;
    if (old) this.#discard(old);
    this.#targets = null;
    const [hw, hh] = [Math.ceil(w / 2), Math.ceil(h / 2)];
    const samples = this.#samples();
    const buffers: WebGLRenderbuffer[] = [];
    const attach = (at: number, format: number, n: number, bw: number, bh: number): void => {
      const buffer = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, format, bw, bh);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, buffer);
      buffers.push(buffer);
    };
    const many = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, many);
    attach(gl.COLOR_ATTACHMENT0, gl.RGBA16F, samples, w, h);
    attach(gl.COLOR_ATTACHMENT1, gl.RGBA16F, samples, w, h);
    attach(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24, samples, w, h);
    const mirror = this.#target(hw, hh, gl.RGBA16F);
    attach(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24, 0, hw, hh);
    const made: Targets = {
      w,
      h,
      many,
      mirror,
      buffers,
      color: this.#target(w, h, gl.RGBA16F),
      aux: this.#target(w, h, gl.RGBA16F),
      shade: this.#target(hw, hh, gl.RGBA8),
      fog: this.#target(Math.ceil(w / 4), Math.ceil(h / 4), gl.RGBA8),
    };
    const { color, aux, shade, fog } = made;
    if (!this.#complete([many, ...[color, aux, mirror, shade, fog].map((target) => target.fbo)])) {
      this.#discard(made);
      this.#full = true;
      return null;
    }
    this.#targets = made;
    return made;
  }

  #use(
    program: WebGLProgram,
    values: Readonly<Record<string, number | readonly number[]>>,
    textures: Readonly<Record<string, WebGLTexture>> = {},
  ): void {
    const gl = this.#gl;
    gl.useProgram(program);
    let places = this.#places.get(program);
    if (!places) this.#places.set(program, (places = new Map()));
    const place = (name: string): WebGLUniformLocation | null => {
      let found = places.get(name);
      if (found === undefined) {
        found = gl.getUniformLocation(program, name);
        places.set(name, found);
      }
      return found;
    };
    for (const [name, value] of Object.entries(values)) {
      if (typeof value === 'number') gl.uniform1f(place(name), value);
      else if (value.length === 2) gl.uniform2fv(place(name), value);
      else if (value.length === 3) gl.uniform3fv(place(name), value);
      else gl.uniform4fv(place(name), value);
    }
    Object.entries(textures).forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(place(name), unit);
    });
  }

  #cover(kit: Kit, target: Target | null, w: number, h: number): void {
    const gl = this.#gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.fbo ?? null);
    gl.viewport(0, 0, w, h);
    gl.bindVertexArray(kit.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  #instances(mesh: Mesh, data: readonly number[]): void {
    const gl = this.#gl;
    if (data.length === 0) return;
    gl.bindVertexArray(mesh.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.instances);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    gl.drawElementsInstanced(
      gl.TRIANGLES,
      mesh.indices,
      gl.UNSIGNED_SHORT,
      0,
      data.length / STRIDE,
    );
  }

  #upload(texture: WebGLTexture, source: HTMLCanvasElement): void {
    const gl = this.#gl;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  /**
   * Draw the flower over the scene already on `c`. Returns false, having drawn nothing, when the
   * graphics chip is unavailable; the caller then draws it flat.
   */
  paint(c: CanvasRenderingContext2D, frame: DepthFrame): boolean {
    const gl = this.#gl;
    const kit = this.#kit;
    if (!kit || this.#full || gl.isContextLost()) return false;
    const {
      scene,
      portrait,
      palette,
      x,
      y,
      radius,
      moment = {},
      t = Infinity,
      sharpness = 1,
    } = frame;
    const garden = frame.garden ?? true;
    const w = Math.max(2, Math.round(c.canvas.width * sharpness));
    const h = Math.max(2, Math.round(c.canvas.height * sharpness));
    if (gl.canvas.width !== w || gl.canvas.height !== h) {
      gl.canvas.width = w;
      gl.canvas.height = h;
    }
    const clock = moment.clock ?? STILL_CLOCK;
    const look = SCENES[scene];
    const to = this.#sized(w, h);
    if (!to) return false;
    const now = flowerMoment(portrait, t);

    // What stands in front of the flower is still drawn flat, on its own sheet.
    const sheet = this.#overlay;
    if (sheet.width !== w || sheet.height !== h) {
      sheet.width = w;
      sheet.height = h;
    }
    const s = sheet.getContext('2d');
    if (!s) return false;
    s.setTransform(1, 0, 0, 1, 0, 0);
    s.clearRect(0, 0, w, h);
    s.scale(w / frame.w, h / frame.h);
    if (garden) {
      paintNoteShapes(s, portrait, palette, x, y, radius, t);
      paintFriends(s, scene, frame.w, x, y, radius, moment);
    }
    s.fillStyle = palette.spark;
    s.textAlign = 'center';
    s.textBaseline = 'middle';
    s.font = `600 ${radius * 0.12}px ${FLOWER_FONT}`;
    // The letter rides on the heart, which stands a little way out of the flower and sways with it.
    const [nod, yaw] = lean(t);
    const out = Math.min(0.05 * portrait.rings.length, 0.4) + 0.05;
    const across = Math.sin(yaw) * Math.cos(nod) * out;
    const down = Math.sin(nod) * out;
    s.fillText(now.glyph, x + across * radius, y + (down + 0.009) * radius, radius * 0.19);

    const { petals, beads } = this.#flower(portrait, palette, t, now);
    const sparks = this.#sparks(portrait, palette, t, clock);

    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE0);
    this.#upload(kit.back, c.canvas);
    this.#upload(kit.over, sheet);

    const sky = {
      uSky0: rgb(look.sky[0]),
      uSky1: rgb(look.sky[1]),
      uSky2: rgb(look.sky[2]),
      uBase: rgb(palette.ground),
      uHalo: rgb(look.halo),
    };
    if (this.#skyOf !== scene) {
      // Only from the scene, because that is what the panorama is kept by.
      this.#use(kit.programs.sky, { ...sky, uBase: rgb(look.base) });
      this.#cover(kit, kit.sky, kit.sky.w, kit.sky.h);
      gl.bindTexture(gl.TEXTURE_2D, kit.sky.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      this.#skyOf = scene;
    }

    const common = {
      uSize: [w, h],
      uCenter: [(x / frame.w) * w, h - (y / frame.h) * h],
      uRadius: (radius / frame.w) * w,
      uTilt: [...lean(t), ...lean(t - SHUTTER)],
      uClock: clock,
      uFloor: garden ? 1 : 0,
      uEnergy: moment.energy ?? 0,
      uMoving: Number.isFinite(t) ? 1 : 0,
    };
    const solids = (mirror: number): void => {
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const values = { ...common, uMirror: mirror, uGround: sky.uBase, uSun: SUN };
      const maps = { uSky: kit.sky.tex, uMap: kit.map };
      this.#use(kit.programs.petal, { ...values, uBead: 0 }, maps);
      this.#instances(kit.petals, petals);
      this.#use(kit.programs.bead, { ...values, uBead: 1 }, maps);
      this.#instances(kit.beads, beads);
    };
    const lights = (mirror: number): void => {
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      this.#use(kit.programs.spark, { ...common, uMirror: mirror });
      this.#instances(kit.sparks, sparks);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    };

    gl.bindFramebuffer(gl.FRAMEBUFFER, to.many);
    gl.viewport(0, 0, w, h);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    solids(0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
    lights(0);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, to.many);
    for (const [from, target] of [
      [gl.COLOR_ATTACHMENT0, to.color],
      [gl.COLOR_ATTACHMENT1, to.aux],
    ] as const) {
      gl.readBuffer(from);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target.fbo);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    // Phones need not write these back to memory.
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [
      gl.COLOR_ATTACHMENT0,
      gl.COLOR_ATTACHMENT1,
      gl.DEPTH_ATTACHMENT,
    ]);
    if (garden) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.mirror.fbo);
      gl.viewport(0, 0, to.mirror.w, to.mirror.h);
      solids(1);
      lights(1);
    }
    gl.disable(gl.DEPTH_TEST);

    this.#use(kit.programs.occlusion, common, { uAux: to.aux.tex });
    this.#cover(kit, to.shade, to.shade.w, to.shade.h);
    this.#use(kit.programs.fog, { ...common, uHalo: sky.uHalo }, { uAux: to.aux.tex });
    this.#cover(kit, to.fog, to.fog.w, to.fog.h);
    this.#use(
      kit.programs.final,
      { ...common, uSky0: sky.uSky0, uSky2: sky.uSky2, uBase: sky.uBase },
      {
        uBack: kit.back,
        uOver: kit.over,
        uColor: to.color.tex,
        uAux: to.aux.tex,
        uShade: to.shade.tex,
        uFog: to.fog.tex,
        uMirrorTex: to.mirror.tex,
      },
    );
    this.#cover(kit, null, w, h);
    if (gl.isContextLost()) return false;
    c.drawImage(gl.canvas as HTMLCanvasElement, 0, 0, frame.w, frame.h);
    return true;
  }

  /** Every petal and bead of the flower, `STRIDE` numbers each, in the order of the shader's inputs. */
  #flower(
    portrait: Portrait,
    palette: FlowerPalette,
    t: number,
    now: ReturnType<typeof flowerMoment>,
  ): { petals: number[]; beads: number[] } {
    const petals: number[] = [];
    const beads: number[] = [];
    const { rings, fold } = portrait;
    const before = flowerMoment(portrait, t - SHUTTER);
    const colors = palette.petals.map(rgb);
    const spark = rgb(palette.spark);
    const ground = rgb(palette.ground);
    const n = rings.length;
    const gap = Math.min(0.05, 0.4 / Math.max(1, n));
    const bead = (
      [px, py]: readonly [number, number],
      [ox, oy]: readonly [number, number],
      r: number,
      dome: number,
      lift: number,
      rank: number,
      color: Rgb,
      glow = 0,
      [lift0, r0]: readonly [number, number] = [lift, r],
    ): void => {
      beads.push(px, py, r, dome, ox, oy, lift, rank, ...color, 0, ...color, glow, lift0, r0);
    };

    for (let i = 0; i < fold * 4; i++) {
      const a = (i / (fold * 4)) * TAU;
      const at = [Math.cos(a) * 0.985, Math.sin(a) * 0.985] as const;
      const size = (beat: number): number => (i % 4 ? 0.006 : 0.012) * (1 + beat * 0.9);
      bead(at, at, size(now.beat), 1, 0, 0, spark, 0.5 + now.beat, [0, size(before.beat)]);
    }
    rings.forEach((ring, k) => {
      const { grow, ringing } = now.rings[k]!;
      if (grow <= 0.01) return;
      const past = Math.max(0, before.rings[k]!.grow);
      const step = TAU / ring.petals;
      const full =
        Math.tan(Math.min(step / 2, 0.6)) *
        (ring.base + ring.tip) *
        0.5 *
        ring.width *
        (ring.long ? 1 : WIDTHS[ring.shape]);
      const reach = (g: number): number => ring.base + (ring.tip - ring.base) * g;
      const [tip, half] = [reach(grow), full * Math.min(1, grow)];
      const [tip0, half0] = [reach(past), full * Math.min(1, past)];
      const stand = (raised: boolean): number => gap * (n - 1 - k) + (raised ? 0.05 : 0);
      const [lift, lift0] = [stand(ringing), stand(before.rings[k]!.ringing)];
      const rank = (n - k) / (n + 1);
      const color = ringing ? spark : colors[ring.color]!;
      const inner = colors[ring.inner]!;
      const glow = ringing ? 1 : 0;
      const mark = ring.long ? 0 : ring.shape + 1;
      for (let i = 0; i < ring.petals; i++) {
        const a = Math.PI / 2 - (i + ring.turn) * step;
        petals.push(a, ring.base, tip, half, tip0, half0, lift, rank);
        petals.push(...color, mark, ...inner, glow, lift0, 0);
        if (ring.long || ring.shape === 2) continue;
        // The small dots of the flat flower become lacquered beads.
        const along = (far: number, turn = 0): readonly [number, number] => [
          Math.cos(a + turn) * far,
          Math.sin(a + turn) * far,
        ];
        const top = lift + (tip - ring.base) * 0.25;
        const top0 = lift0 + (tip0 - ring.base) * 0.25;
        const over = rank + 0.4 / (n + 1);
        if (ring.shape === 0) {
          const size = (wide: number): number => Math.min(0.024, wide * 0.4);
          const [at, was] = [along(tip - half * 0.94), along(tip0 - half0 * 0.94)];
          bead(at, was, size(half), 0.8, top, over, inner, 0, [top0, size(half0)]);
        } else if (ring.shape === 1) {
          bead(along(tip), along(tip0), 0.014, 1, top, over, spark, 0.3, [top0, 0.014]);
        } else {
          const at = along(ring.tip - 0.02, -step / 2);
          bead(at, at, 0.018 * grow, 1, lift, rank, inner, 0, [lift0, 0.018 * past]);
        }
      }
    });
    const heart = (beat: number): number => 0.128 * (1 + beat * 0.06);
    const high = gap * n;
    bead([0, 0], [0, 0], heart(now.beat), 0.35, high, 1, spark, 0, [high, heart(before.beat)]);
    bead([0, 0], [0, 0], 0.108, 0.25, high + 0.03, 1.1, ground);
    return { petals, beads };
  }

  /** Motes that hang in the air, and a spray from each ring when its note sounds. */
  #sparks({ rings }: Portrait, palette: FlowerPalette, t: number, clock: number): number[] {
    const out: number[] = [];
    const push = (
      at: readonly number[],
      size: number,
      moved: readonly number[],
      light: number,
      color: Rgb,
    ): void => void out.push(...at, size, ...moved, light, ...color, 0, 0, 0, 0, 0, 0, 0);
    const spark = rgb(palette.spark);
    for (let i = 0; i < MOTES; i++) {
      const phase = fixed(i, 1) * TAU;
      const rise = (fixed(i, 2) + clock * (0.012 + 0.02 * fixed(i, 3))) % 1;
      const at = [
        (fixed(i, 4) * 2 - 1) * 1.7 + 0.06 * Math.sin(clock * 0.7 + phase),
        rise * 2.3 - 1.05,
        fixed(i, 5) * 1.5 - 0.9,
      ];
      const light = Math.sin(rise * Math.PI) * (0.35 + 0.3 * Math.sin(clock * 1.7 + phase));
      push(at, 0.008 + 0.014 * fixed(i, 6), [0, 0, 0], light, spark);
    }
    if (!Number.isFinite(t)) return out;
    rings.forEach((ring, k) => {
      for (const time of [ring.time, ...(ring.again ?? [])]) {
        const age = t - time;
        if (age < 0 || age >= SPARK_LIFE) continue;
        const color = rgb(palette.petals[ring.color]!);
        for (let i = 0; i < SPARKS_PER_NOTE; i++) {
          const id = k * SPARKS_PER_NOTE + i;
          const angle = ((i + fixed(id, 7)) / SPARKS_PER_NOTE) * TAU;
          const speed = 0.9 + 1.3 * fixed(id, 8);
          const place = (a: number): [number, number, number] => {
            // Air slows each spark; its weight then brings it down.
            const far = ring.tip * 0.8 + (speed * (1 - Math.exp(-3.2 * a))) / 3.2;
            return [
              Math.cos(angle) * far,
              Math.sin(angle) * far - 0.22 * a * a,
              0.15 + 0.5 * (fixed(id, 9) - 0.3) * a,
            ];
          };
          const at = place(age);
          const was = place(Math.max(0, age - SHUTTER));
          const left = 1 - age / SPARK_LIFE;
          push(
            at,
            (0.01 + 0.014 * fixed(id, 10)) * (0.4 + 0.6 * left),
            at.map((value, axis) => value - was[axis]!),
            left * left * 2.2,
            i % 3 ? color : spark,
          );
        }
      }
    });
    return out;
  }
}
