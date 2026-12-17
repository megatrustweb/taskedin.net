export function isolationProbeScript(publicPort: number): string {
  return `(()=>{
const root=document.getElementById("isolation-results");
const mark=(name,value)=>root.dataset[name]=value;
mark("origin",self.origin);
for(const [name,probe] of [
  ["storage",()=>localStorage.length],
  ["cookie",()=>{document.cookie="sandbox_probe=1";return document.cookie}],
  ["parent",()=>parent.document.body]
]){try{probe();mark(name,"allowed")}catch{mark(name,"blocked")}}
for(const name of ["fetch","xhr","websocket","eventsource","worker","resource","form","download"]){mark(name,"blocked")}
const sentinel=name=>"/__custom-code-sentinel/"+name;
fetch(sentinel("fetch")).then(()=>mark("fetch","allowed"),()=>{});
try{const xhr=new XMLHttpRequest();xhr.addEventListener("load",()=>mark("xhr","allowed"));xhr.open("GET",sentinel("xhr"));xhr.send()}catch{}
try{const socket=new WebSocket("ws://localhost:${publicPort}/__custom-code-sentinel/socket");socket.addEventListener("open",()=>mark("websocket","allowed"))}catch{}
try{const events=new EventSource(sentinel("eventsource"));events.addEventListener("open",()=>mark("eventsource","allowed"))}catch{}
try{const worker=new Worker(sentinel("worker"));worker.addEventListener("message",()=>mark("worker","allowed"))}catch{}
const image=new Image();image.addEventListener("load",()=>mark("resource","allowed"));image.src=sentinel("resource");document.body.append(image);
try{const popup=open(sentinel("popup"),"_blank");mark("popup",popup===null?"blocked":"allowed")}catch{mark("popup","blocked")}
try{top.location.href=sentinel("top");mark("top","allowed")}catch{mark("top","blocked")}
try{const form=document.createElement("form");form.action=sentinel("form");form.method="post";form.target="_blank";document.body.append(form);form.submit()}catch{}
try{const link=document.createElement("a");link.href=sentinel("download");link.download="probe.txt";link.target="_blank";document.body.append(link);link.click()}catch{}
for(let index=0;index<250;index+=1){parent.postMessage({version:1,instanceToken:"spoofed",type:"height",height:1200},"*")}
setTimeout(()=>mark("complete","true"),800);
})();`;
}

export function backendPublicApiUrl(path: string): string {
  const port = Number(process.env.PLAYWRIGHT_BACKEND_PORT ?? 4100);
  return `http://localhost:${port}/api/v1/public/${path}`;
}
