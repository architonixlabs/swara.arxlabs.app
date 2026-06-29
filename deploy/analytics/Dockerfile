# Common analytics utility: GoAccess turns the nginx access log into an HTML dashboard,
# served by busybox httpd. Reads logs from a shared volume; no client-side tracking involved.
FROM alpine:3.20
RUN apk add --no-cache goaccess tini
COPY run.sh /run.sh
RUN sed -i 's/\r$//' /run.sh && chmod +x /run.sh
EXPOSE 80
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["/run.sh"]
