// Fixed dimensions keep caller-controlled headers and credentials out of the timing log.
export function renderGatewayObservability({ publicHost, adminHost }) {
  const fields = {
    version: 1,
    time: "$time_iso8601",
    request_id: "$request_id",
    site: "$taskedin_log_site",
    method: "$taskedin_log_method",
    path: "$uri",
    status: "$status",
    bytes: "$body_bytes_sent",
    request_seconds: "$request_time",
    upstream_connect_seconds: "$upstream_connect_time",
    upstream_header_seconds: "$upstream_header_time",
    upstream_response_seconds: "$upstream_response_time",
    upstream_status: "$upstream_status",
    response_type: "$taskedin_log_response_type",
    rsc: "$taskedin_log_rsc",
    prefetch: "$taskedin_log_prefetch"
  };
  return `# Timing values are seconds; upstream values may be '-' or contain retry lists.
# No query strings, request bodies, cookies, credentials, IPs, or user agents.
log_format taskedin_performance escape=json '${JSON.stringify(fields)}';
map $server_name $taskedin_log_site {
  default default;
  ${publicHost} public;
  ${adminHost} admin;
}
map $request_method $taskedin_log_method {
  default OTHER;
  GET GET;
  HEAD HEAD;
  POST POST;
  PUT PUT;
  PATCH PATCH;
  DELETE DELETE;
  OPTIONS OPTIONS;
}
map $http_rsc $taskedin_log_rsc {
  default 0;
  1 1;
}
map "$http_next_router_prefetch:$http_purpose:$http_sec_purpose" $taskedin_log_prefetch {
  default 0;
  ~^1: 1;
  "~*(^|:)prefetch([;:]|$)" 1;
}
map $sent_http_content_type $taskedin_log_response_type {
  default other;
  ~*^text/html document;
  ~*^text/x-component rsc;
  ~*^application/json json;
  ~*^(text/css|application/javascript|text/javascript|image/|font/) asset;
}`;
}
