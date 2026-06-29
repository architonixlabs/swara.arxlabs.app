# Common analytics utility: GoAccess turns the nginx access log into an HTML dashboard, served by
# darkhttpd (tiny static server with built-in HTTP basic auth). No client-side tracking involved.
FROM alpine:3.20
RUN apk add --no-cache goaccess darkhttpd tini
COPY run.sh /run.sh
RUN sed -i 's/\r$//' /run.sh && chmod +x /run.sh
EXPOSE 80
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["/run.sh"]
