import{g as l,bD as Vs,j as e,dN as Sl}from"./index-8mthXm_D.js";var $i=["data-feedback-toolbar","data-annotation-popup","data-annotation-marker"],Ns=$i.flatMap(t=>[`:not([${t}])`,`:not([${t}] *)`]).join(""),Hs="feedback-freeze-styles",Ys="__agentation_freeze";function Cl(){return typeof window>"u"?{frozen:!1,installed:!0,origSetTimeout:setTimeout,origSetInterval:setInterval,origRAF:n=>0,pausedAnimations:[],frozenTimeoutQueue:[],frozenRAFQueue:[]}:window[Ys]??{frozen:!1,installed:!1,origSetTimeout:window.setTimeout.bind(window),origSetInterval:window.setInterval.bind(window),origRAF:window.requestAnimationFrame.bind(window),pausedAnimations:[],frozenTimeoutQueue:[],frozenRAFQueue:[]}}var Le=Cl();function Ri(){if(typeof window>"u")return;const t=window;Le=t[Ys]??(t[Ys]=Le),!Le.installed&&(window.setTimeout=(n,o,...s)=>typeof n=="string"?Le.origSetTimeout(n,o):Le.origSetTimeout((...r)=>{Le.frozen?Le.frozenTimeoutQueue.push(()=>n(...r)):n(...r)},o,...s),window.setInterval=(n,o,...s)=>typeof n=="string"?Le.origSetInterval(n,o):Le.origSetInterval((...r)=>{Le.frozen||n(...r)},o,...s),window.requestAnimationFrame=n=>Le.origRAF(o=>{Le.frozen?Le.frozenRAFQueue.push(n):n(o)}),Le.installed=!0)}var ze=Le.origSetTimeout,Ei=Le.origSetInterval,es=Le.origRAF;function Ml(t){return t?$i.some(n=>!!t.closest?.(`[${n}]`)):!1}function $l(){if(typeof document>"u"||(Ri(),Le.frozen))return;Le.frozen=!0,Le.frozenTimeoutQueue=[],Le.frozenRAFQueue=[];let t=document.getElementById(Hs);t||(t=document.createElement("style"),t.id=Hs),t.textContent=`
    *${Ns},
    *${Ns}::before,
    *${Ns}::after {
      animation-play-state: paused !important;
      transition: none !important;
    }
  `,document.head.appendChild(t),Le.pausedAnimations=[];try{document.getAnimations().forEach(n=>{if(n.playState!=="running")return;const o=n.effect?.target;Ml(o)||(n.pause(),Le.pausedAnimations.push(n))})}catch{}document.querySelectorAll("video").forEach(n=>{n.paused||(n.dataset.wasPaused="false",n.pause())})}function qr(){if(typeof document>"u"||!Le.frozen)return;Le.frozen=!1;const t=Le.frozenTimeoutQueue;Le.frozenTimeoutQueue=[];for(const o of t)Le.origSetTimeout(()=>{if(Le.frozen){Le.frozenTimeoutQueue.push(o);return}try{o()}catch(s){console.warn("[agentation] Error replaying queued timeout:",s)}},0);const n=Le.frozenRAFQueue;Le.frozenRAFQueue=[];for(const o of n)Le.origRAF(s=>{if(Le.frozen){Le.frozenRAFQueue.push(o);return}o(s)});for(const o of Le.pausedAnimations)try{o.play()}catch(s){console.warn("[agentation] Error resuming animation:",s)}Le.pausedAnimations=[],document.getElementById(Hs)?.remove(),document.querySelectorAll("video").forEach(o=>{o.dataset.wasPaused==="false"&&(o.play().catch(()=>{}),delete o.dataset.wasPaused)})}function Gr(){const t=l.useMemo(()=>{let n=0;const o=new Set,s=()=>(o.forEach(clearTimeout),o.clear(),++n),r=a=>a===n;return{start:s,isCurrent:r,schedule:(a,h,d)=>{if(!r(a))return;const y=ze(()=>{o.delete(y),r(a)&&h()},d);o.add(y)}}},[]);return l.useEffect(()=>()=>{t.start()},[t]),t}function Rl(t,n,o,s){const r=y=>s.get(y.id)??y.id,i=new Map(t.map(y=>[r(y),y])),a=new Map(n.map(y=>[r(y),y])),h=new Set(o.map(y=>y.id)),d=[];for(const y of o){const p=i.get(y.id),f=a.get(y.id);if(p&&!f)continue;const b=f&&p&&f.comment!==p.comment;d.push(b?{...y,comment:f.comment}:y)}for(const[y,p]of a)!i.has(y)&&!h.has(y)&&d.push(p);return d}function go(t){if(t.tagName!=="IFRAME")return null;try{return t.contentDocument}catch{return null}}function $t(t,n=document){if(t===n)return null;try{return t.defaultView?.frameElement}catch{return null}}function Ks(t){return t.nodeType===11&&"host"in t}function Yn(t){const n=t.getBoundingClientRect(),o=t.offsetWidth?n.width/t.offsetWidth:1,s=t.offsetHeight?n.height/t.offsetHeight:1,r=t.ownerDocument.defaultView?.getComputedStyle(t),i=p=>parseFloat(p||"0")||0,a=i(r?.paddingLeft),h=i(r?.paddingTop),d=t.clientWidth-a-i(r?.paddingRight),y=t.clientHeight-h-i(r?.paddingBottom);return{x:n.left+(t.clientLeft+a)*o,y:n.top+(t.clientTop+h)*s,sx:o,sy:s,width:d*o,height:y*s}}function Vr(t){try{const n=new URL(t);return n.origin+n.pathname}catch{return t}}function El(t,n,o,s=document){let r=$t(t,s);for(;r;){const i=Yn(r);n=i.x+n*i.sx,o=i.y+o*i.sy,r=$t(r.ownerDocument,s)}return{x:n,y:o}}function ct(t,n=document){const o=t.getBoundingClientRect();return Ii(t.ownerDocument,o,n)}function Ii(t,n,o){if(!$t(t,o))return n;let s=n.left,r=n.top,i=n.right,a=n.bottom,h=$t(t,o);for(;h;){const d=Yn(h);s=Math.max(d.x,d.x+s*d.sx),r=Math.max(d.y,d.y+r*d.sy),i=Math.min(d.x+d.width,d.x+i*d.sx),a=Math.min(d.y+d.height,d.y+a*d.sy),h=$t(h.ownerDocument,o)}return new DOMRect(s,r,Math.max(0,i-s),Math.max(0,a-r))}function ns(t){const n=[];for(const o of t.querySelectorAll("*"))o.tagName==="IFRAME"&&n.push(o),o.shadowRoot&&o.tagName!=="AGENTATION-TOOLBAR"&&n.push(...ns(o.shadowRoot));return n}function Il(t,n,o,s=document){const r=[];for(let f=$t(t.ownerDocument,s);f;f=$t(f.ownerDocument,s))r.unshift(f);if(!r.length)return;const i=r.map(f=>{const b=Yn(f);return n=(n-b.x)/b.sx,o=(o-b.y)/b.sy,{index:ns(f.ownerDocument).indexOf(f),id:f.id||void 0,url:go(f)?.URL??""}}),a=t.ownerDocument.defaultView;let h=!1;for(let f=t;f;f=f.parentElement)if(["fixed","sticky"].includes(a.getComputedStyle(f).position)){h=!0;break}const d=h?0:a.scrollX,y=h?0:a.scrollY,p=t.getBoundingClientRect();return{path:i,x:n+d,y:o+y,fixed:h,boundingBox:{x:p.left+d,y:p.top+y,width:p.width,height:p.height}}}function Nl(t=document){const n=new Map,o=s=>{let r=n.get(s);return r||(r=ns(s),n.set(s,r)),r};return s=>Ll(s,t,o)}function Ll(t,n=document,o=ns){const s=t.frame;if(!s)return t;let r=n;for(const R of s.path){const v=o(r),D=R.id?v.find(N=>N.id===R.id):v[R.index],w=D&&go(D);if(!w||Vr(w.URL)!==Vr(R.url))return null;r=w}const i=r.defaultView,a=s.fixed?0:i.scrollX,h=s.fixed?0:i.scrollY;let d=s.x-a,y=s.y-h;for(let R=r,v=$t(r,n);v;v=$t(R,n)){const D=R.defaultView;if(d<0||y<0||d>D.innerWidth||y>D.innerHeight)return null;const w=Yn(v);if(w.width<=0||w.height<=0)return null;d=w.x+d*w.sx,y=w.y+y*w.sy,R=v.ownerDocument}const p=s.boundingBox,f=Ii(r,new DOMRect(p.x-a,p.y-h,p.width,p.height),n),b=n.defaultView;return{...t,x:d/b.innerWidth*100,y:y+(t.isFixed?0:b.scrollY),boundingBox:{x:f.x,y:f.y+(t.isFixed?0:b.scrollY),width:f.width,height:f.height}}}function Tl(t,n,o){if(!("clientX"in t)||n===o)return t;const s=El(n,t.clientX,t.clientY,o);return new Proxy(t,{get(r,i){if(i==="clientX")return s.x;if(i==="clientY")return s.y;const a=Reflect.get(r,i,r);return typeof a=="function"?a.bind(r):a}})}function Dl(t,n){const o=new Set([t]),s=new Set;let r=[],i=new Set,a=!1,h=!1,d;const y=(f,b)=>{const R=v=>f.listener(Tl(v,b,t));f.handlers.set(b,R),b.addEventListener(f.type,R,f.options)},p=()=>{if(a=!1,!h)return;const f=new Set,b=new Set,R=[],v=D=>{R.push(D);for(const w of D.querySelectorAll("*"))if(!w.matches("agentation-toolbar, [data-agentation-portal]")&&(w.shadowRoot&&v(w.shadowRoot),w.tagName==="IFRAME")){b.add(w);const N=go(w);N&&!f.has(N)&&(f.add(N),v(N))}};f.add(t),v(t);for(const D of o)if(!f.has(D)){for(const w of s){const N=w.handlers.get(D);N&&D.removeEventListener(w.type,N,w.options),w.handlers.delete(D)}o.delete(D)}for(const D of f)if(!o.has(D)){o.add(D);for(const w of s)y(w,D)}for(const D of i)b.has(D)||D.removeEventListener("load",p);for(const D of b)i.has(D)||D.addEventListener("load",p);i=b,d?.disconnect(),i.forEach(D=>d?.observe(D)),r.forEach(D=>D.disconnect()),r=R.map(D=>{const w=new MutationObserver(N=>{N.some(M=>[...M.addedNodes,...M.removedNodes].some(A=>A.nodeType===1&&!A.closest("agentation-toolbar, [data-agentation-portal]")&&(A.tagName==="IFRAME"||!!A.shadowRoot||!!A.querySelector("iframe"))))&&!a&&(a=!0,queueMicrotask(p))});return w.observe(D,{childList:!0,subtree:!0}),w}),n?.()};return{start(){h||(h=!0,typeof ResizeObserver=="function"&&(d=new ResizeObserver(()=>n?.())),p())},stop(){h=!1,d?.disconnect(),d=void 0,r.forEach(f=>f.disconnect()),r=[];for(const f of i)f.removeEventListener("load",p);i.clear();for(const f of s)for(const[b,R]of f.handlers)b.removeEventListener(f.type,R,f.options);s.clear(),o.clear(),o.add(t)},addEventListener(f,b,R){const v={type:f,listener:b,options:R,handlers:new Map};s.add(v);for(const D of o)y(v,D)},removeEventListener(f,b,R){for(const v of s)if(v.type===f&&v.listener===b){for(const[D,w]of v.handlers)D.removeEventListener(f,w,v.options);s.delete(v)}},querySelectorAll(f){return[...o].flatMap(b=>[...b.querySelectorAll(f)])}}}var Js=["data-testid","data-test","data-qa","data-cy","data-component"];function ho(t,n=Js){const o={};for(const s of[...new Set(n)].slice(0,16)){if(!/^[a-zA-Z_][\w:.-]*$/.test(s))continue;const r=t.getAttribute(s);r!=null&&r.length<=500&&Object.defineProperty(o,s,{value:r,enumerable:!0})}return o}function Bl(t,n=Js){return Object.entries(ho(t,n)).filter(([o,s])=>/^data-[a-z0-9_-]+$/.test(o)&&s.length<=120).slice(0,2).map(([o,s])=>`[${o}="${s.replace(/[\\"\n\r\f\0]/g,r=>r==="\\"||r==='"'?`\\${r}`:`\\${r.charCodeAt(0).toString(16)} `)}"]`).join("")}function Hn(t){if(t.parentElement)return t.parentElement;const n=t.getRootNode();return Ks(n)?n.host:null}function pt(t,n){let o=t;for(;o;){if(o.matches(n))return o;o=Hn(o)}return null}function Ni(t,n=4,o){const s=[];let r=t,i=0;for(;r&&i<n;){const h=r.tagName.toLowerCase();if(h==="html"||h==="body"){s.length===0&&s.push(h);break}let d=h;if(r.id)d=`#${r.id}`;else if(r.className&&typeof r.className=="string"){const p=r.className.split(/\s+/).find(f=>f.length>2&&!f.match(/^[a-z]{1,2}$/)&&!f.match(/[A-Z0-9]{5,}/));p&&(d=`.${p.split("_")[0]}`)}d+=Bl(r,o);const y=Hn(r);!r.parentElement&&y&&(d=`⟨shadow⟩ ${d}`),s.unshift(d),r=y,i++}const a=$t(t.ownerDocument);return(a?Ni(a,2)+" > ⟨iframe⟩ ":"")+s.join(" > ")}function Pl(t){let n="";for(const o of t.childNodes)if(o.nodeType===Node.TEXT_NODE){const s=o.textContent?.trim();s&&(n+=(n?" ":"")+s)}return n}function zn(t,n){const o=Ni(t,4,n);if(t.dataset.element)return{name:t.dataset.element,path:o};const s=t.tagName.toLowerCase();if(["path","circle","rect","line","g"].includes(s)){const r=pt(t,"svg");if(r){const i=Hn(r);if(i?.namespaceURI==="http://www.w3.org/1999/xhtml")return{name:`graphic in ${zn(i).name}`,path:o}}return{name:"graphic element",path:o}}if(s==="svg"){const r=Hn(t);if(r?.tagName.toLowerCase()==="button"){const i=r.textContent?.trim();return{name:i?`icon in "${i}" button`:"button icon",path:o}}return{name:"icon",path:o}}if(s==="button"){const r=t.textContent?.trim(),i=t.getAttribute("aria-label");return i?{name:`button [${i}]`,path:o}:{name:r?`button "${r.slice(0,25)}"`:"button",path:o}}if(s==="a"){const r=t.textContent?.trim(),i=t.getAttribute("href");return r?{name:`link "${r.slice(0,25)}"`,path:o}:i?{name:`link to ${i.slice(0,30)}`,path:o}:{name:"link",path:o}}if(s==="input"){const r=t.getAttribute("type")||"text",i=t.getAttribute("placeholder"),a=t.getAttribute("name");return i?{name:`input "${i}"`,path:o}:a?{name:`input [${a}]`,path:o}:{name:`${r} input`,path:o}}if(["h1","h2","h3","h4","h5","h6"].includes(s)){const r=t.textContent?.trim();return{name:r?`${s} "${r.slice(0,35)}"`:s,path:o}}if(s==="p"){const r=t.textContent?.trim();return r?{name:`paragraph: "${r.slice(0,40)}${r.length>40?"...":""}"`,path:o}:{name:"paragraph",path:o}}if(s==="span"||s==="label"){const r=t.textContent?.trim();return r&&r.length<40?{name:`"${r}"`,path:o}:{name:s,path:o}}if(s==="li"){const r=t.textContent?.trim();return r&&r.length<40?{name:`list item: "${r.slice(0,35)}"`,path:o}:{name:"list item",path:o}}if(s==="blockquote")return{name:"blockquote",path:o};if(s==="code"){const r=t.textContent?.trim();return r&&r.length<30?{name:`code: \`${r}\``,path:o}:{name:"code",path:o}}if(s==="pre")return{name:"code block",path:o};if(s==="img"){const r=t.getAttribute("alt");return{name:r?`image "${r.slice(0,30)}"`:"image",path:o}}if(s==="video")return{name:"video",path:o};if(["div","section","article","nav","header","footer","aside","main"].includes(s)){const r=t.className,i=t.getAttribute("role"),a=t.getAttribute("aria-label");if(a)return{name:`${s} [${a}]`,path:o};if(i)return{name:`${i}`,path:o};const h=Pl(t);if(h&&h.length<50)return{name:`"${h}"`,path:o};if(typeof r=="string"&&r){const d=r.split(/[\s_-]+/).map(y=>y.replace(/[A-Z0-9]{5,}.*$/,"")).filter(y=>y.length>2&&!/^[a-z]{1,2}$/.test(y)).slice(0,2);if(d.length>0)return{name:d.join(" "),path:o}}return{name:s==="div"?"container":s,path:o}}return{name:s,path:o}}function io(t){const n=[],o=t.textContent?.trim();o&&o.length<100&&n.push(o);const s=t.previousElementSibling;if(s){const i=s.textContent?.trim();i&&i.length<50&&n.unshift(`[before: "${i.slice(0,40)}"]`)}const r=t.nextElementSibling;if(r){const i=r.textContent?.trim();i&&i.length<50&&n.push(`[after: "${i.slice(0,40)}"]`)}return n.join(" ")}function Po(t){const n=Hn(t);if(!n)return"";const o=t.getRootNode(),r=(Ks(o)&&t.parentElement?Array.from(t.parentElement.children):Array.from(n.children)).filter(p=>p!==t&&p.namespaceURI==="http://www.w3.org/1999/xhtml");if(r.length===0)return"";const i=r.slice(0,4).map(p=>{const f=p.tagName.toLowerCase(),b=p.className;let R="";if(typeof b=="string"&&b){const v=b.split(/\s+/).map(D=>D.replace(/[_][a-zA-Z0-9]{5,}.*$/,"")).find(D=>D.length>2&&!/^[a-z]{1,2}$/.test(D));v&&(R=`.${v}`)}if(f==="button"||f==="a"){const v=p.textContent?.trim().slice(0,15);if(v)return`${f}${R} "${v}"`}return`${f}${R}`});let h=n.tagName.toLowerCase();if(typeof n.className=="string"&&n.className){const p=n.className.split(/\s+/).map(f=>f.replace(/[_][a-zA-Z0-9]{5,}.*$/,"")).find(f=>f.length>2&&!/^[a-z]{1,2}$/.test(f));p&&(h=`.${p}`)}const d=n.children.length,y=d>i.length+1?` (${d} total in ${h})`:"";return i.join(", ")+y}function lo(t){const n=t.className;return typeof n!="string"||!n?"":n.split(/\s+/).filter(s=>s.length>0).map(s=>{const r=s.match(/^([a-zA-Z][a-zA-Z0-9_-]*?)(?:_[a-zA-Z0-9]{5,})?$/);return r?r[1]:s}).filter((s,r,i)=>i.indexOf(s)===r).join(", ")}var Li=new Set(["none","normal","auto","0px","rgba(0, 0, 0, 0)","transparent","static","visible"]),Al=new Set(["p","span","h1","h2","h3","h4","h5","h6","label","li","td","th","blockquote","figcaption","caption","legend","dt","dd","pre","code","em","strong","b","i","a","time","cite","q"]),Ol=new Set(["input","textarea","select"]),Fl=new Set(["img","video","canvas","svg"]),Wl=new Set(["div","section","article","nav","header","footer","aside","main","ul","ol","form","fieldset"]);function Ao(t){if(typeof window>"u")return{};const n=(t.ownerDocument.defaultView??window).getComputedStyle(t),o={},s=t.tagName.toLowerCase();let r;Al.has(s)?r=["color","fontSize","fontWeight","fontFamily","lineHeight"]:s==="button"||s==="a"&&t.getAttribute("role")==="button"?r=["backgroundColor","color","padding","borderRadius","fontSize"]:Ol.has(s)?r=["backgroundColor","color","padding","borderRadius","fontSize"]:Fl.has(s)?r=["width","height","objectFit","borderRadius"]:Wl.has(s)?r=["display","padding","margin","gap","backgroundColor"]:r=["color","fontSize","margin","padding","backgroundColor"];for(const i of r){const a=i.replace(/([A-Z])/g,"-$1").toLowerCase(),h=n.getPropertyValue(a);h&&!Li.has(h)&&(o[i]=h)}return o}var zl=["color","backgroundColor","borderColor","fontSize","fontWeight","fontFamily","lineHeight","letterSpacing","textAlign","width","height","padding","margin","border","borderRadius","display","position","top","right","bottom","left","zIndex","flexDirection","justifyContent","alignItems","gap","opacity","visibility","overflow","boxShadow","transform"];function Oo(t){if(typeof window>"u")return"";const n=(t.ownerDocument.defaultView??window).getComputedStyle(t),o=[];for(const s of zl){const r=s.replace(/([A-Z])/g,"-$1").toLowerCase(),i=n.getPropertyValue(r);i&&!Li.has(i)&&o.push(`${r}: ${i}`)}return o.join("; ")}function Hl(t){if(!t)return;const n={},o=t.split(";").map(s=>s.trim()).filter(Boolean);for(const s of o){const r=s.indexOf(":");if(r>0){const i=s.slice(0,r).trim(),a=s.slice(r+1).trim();i&&a&&(n[i]=a)}}return Object.keys(n).length>0?n:void 0}function Fo(t){const n=[],o=t.getAttribute("role"),s=t.getAttribute("aria-label"),r=t.getAttribute("aria-describedby"),i=t.getAttribute("tabindex"),a=t.getAttribute("aria-hidden");return o&&n.push(`role="${o}"`),s&&n.push(`aria-label="${s}"`),r&&n.push(`aria-describedby="${r}"`),i&&n.push(`tabindex=${i}`),a==="true"&&n.push("aria-hidden"),t.matches("a, button, input, select, textarea, [tabindex]")&&n.push("focusable"),n.join(", ")}function mo(t){const n=[];let o=t;for(;o&&o.tagName.toLowerCase()!=="html";){const r=o.tagName.toLowerCase();let i=r;if(o.id)i=`${r}#${o.id}`;else if(o.className&&typeof o.className=="string"){const h=o.className.split(/\s+/).map(d=>d.replace(/[_][a-zA-Z0-9]{5,}.*$/,"")).find(d=>d.length>2);h&&(i=`${r}.${h}`)}const a=Hn(o);!o.parentElement&&a&&(i=`⟨shadow⟩ ${i}`),n.unshift(i),o=a}const s=$t(t.ownerDocument);return(s?mo(s)+" > ⟨iframe⟩ ":"")+n.join(" > ")}var Ti="agentation-toolbar, [data-agentation-root], [data-feedback-toolbar], [data-annotation-popup], [data-annotation-marker]",Yl=new Set(["DIV","SPAN","SECTION","ARTICLE","MAIN","ASIDE","HEADER","FOOTER","NAV"]);function Jo(t,n){let o=document.elementFromPoint(t,n);const s=new Set;for(;o&&!s.has(o);){s.add(o);const r=go(o);let i;if(r){const a=Yn(o);t=(t-a.x)/a.sx,n=(n-a.y)/a.sy,i=r.elementFromPoint?.(t,n)}else i=o.shadowRoot?.elementFromPoint?.(t,n);if(!i||i===o)break;o=i}return o}function Xl(t){if(typeof t.checkVisibility=="function")return t.checkVisibility({checkOpacity:!0,checkVisibilityCSS:!0});const n=getComputedStyle(t);if(n.visibility==="hidden"||n.visibility==="collapse")return!1;let o=t;for(;o;){const s=getComputedStyle(o);if(s.opacity==="0"||s.display==="none"||s.contentVisibility==="hidden")return!1;const r=o.getRootNode();o=o.parentElement||(Ks(r)?r.host:null)}return!0}function Di(t,n){const o=[],s=new Set,r=(i,a,h)=>{for(const d of i){if(s.has(d))continue;if(s.add(d),d.shadowRoot){const p=d.shadowRoot,f=p.elementsFromPoint?.(a,h)??[];r(f.length?f:[p.elementFromPoint?.(a,h)].filter(Boolean),a,h)}const y=go(d);if(y){const p=Yn(d),f=(a-p.x)/p.sx,b=(h-p.y)/p.sy;r(y.elementsFromPoint?.(f,b)??[y.elementFromPoint?.(f,b)].filter(Boolean),f,b)}d!==d.ownerDocument.body&&d!==d.ownerDocument.documentElement&&!pt(d,Ti)&&Xl(d)&&o.push(d)}};return r(document.elementsFromPoint?.(t,n)??[document.elementFromPoint(t,n)].filter(Boolean),t,n),o}function Wo(t,n,o){if(o.width<=0||o.height<=0)return null;let s=null,r=1/0;for(const i of Di(t,n)){const a=ct(i),h=a.width/o.width,d=a.height/o.height;if(h<.5||h>2||d<.5||d>2)continue;const y=Math.abs(Math.log(h))+Math.abs(Math.log(d));y<r&&(s=i,r=y)}return s}function Kr(t,n){const o=Jo(t,n);if(!o||pt(o,Ti))return null;const s=Di(t,n);for(const a of s)if(!Yl.has(a.tagName)&&!a.shadowRoot||Array.from(a.childNodes).some(h=>h.nodeType===Node.TEXT_NODE&&h.textContent?.trim()))return a;let r=null,i=1/0;for(const a of s){const h=ct(a),d=h.width*h.height;d>0&&d<i&&(r=a,i=d)}return r}function Ul(t){const n=l.useCallback(o=>t?(window.addEventListener("hashchange",o),window.addEventListener("popstate",o),()=>{window.removeEventListener("hashchange",o),window.removeEventListener("popstate",o)}):()=>{},[t]);return l.useSyncExternalStore(n,()=>window.location.pathname+(t?window.location.hash:""),()=>"/")}var zo=new Map;function Ql(t,n){const o=(zo.get(t)??Promise.resolve()).then(n),s=o.then(()=>{},()=>{});return zo.set(t,s),s.then(()=>{zo.get(t)===s&&zo.delete(t)}),o}function ql(t,n,o){try{const s=new URL(t,o);return s.origin===o&&s.pathname+s.hash===n}catch{return!1}}var Jr=typeof window>"u"?l.useEffect:l.useLayoutEffect;function Gl(t){const[n,o]=l.useState(null);return Jr(()=>{const s=document.createElement("div");return s.setAttribute("data-agentation-portal",""),s.style.display="contents",o(s),()=>s.remove()},[]),Jr(()=>{if(!n)return;const s=t??document.body;if(s.ownerDocument!==document){console.warn("[Agentation] portalContainer belongs to another document; the toolbar will not render.");return}let r=document.activeElement;for(;r?.shadowRoot?.activeElement;)r=r.shadowRoot.activeElement;const i=r&&n.contains(document.activeElement)?r:null;typeof n.hidePopover=="function"&&n.matches(":popover-open")&&n.hidePopover(),s.appendChild(n),t&&typeof n.showPopover=="function"?(n.setAttribute("popover","manual"),n.style.cssText="position:fixed;inset:0 auto auto 0;margin:0;padding:0;border:0;background:transparent;width:0;height:0;overflow:visible;pointer-events:none",n.showPopover()):(n.removeAttribute("popover"),n.style.cssText="display:contents"),i?.focus({preventScroll:!0})},[n,t]),n}var Vl=({mode:t="open",delegatesFocus:n,slotAssignment:o,host:s="div",children:r,className:i,...a})=>{const h=l.useRef(null),[d,y]=l.useState(null);l.useLayoutEffect(()=>{const f=h.current;if(!f||f.shadowRoot)return;const b=f.attachShadow({mode:t,delegatesFocus:n,slotAssignment:o});y(b)},[]);const p=s;return e.jsx(p,{ref:h,...a,...s.includes("-")?{class:i}:{className:i},children:d&&Vs.createPortal(r,d)})};function Zs(t,n,o){const s=l.useRef(o);l.useLayoutEffect(()=>{s.current=o},[o]),l.useLayoutEffect(()=>{const r=t.current;if(!n||!r)return;let i=!1;const a=r.getAnimations?.()??[];return Promise.allSettled(a.map(h=>h.finished)).then(()=>{i||s.current()}),()=>{i=!0}},[t,n])}var Bi=`@charset "UTF-8";
.styles-module__popup___IhzrD svg[fill=none] {
  fill: none !important;
}
.styles-module__popup___IhzrD svg[fill=none] :not([fill]) {
  fill: none !important;
}

@keyframes styles-module__popupEnter___AuQDN {
  from {
    opacity: 0;
    transform: translateX(-50%) scale(0.95) translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateX(-50%) scale(1) translateY(0);
  }
}
@keyframes styles-module__popupExit___JJKQX {
  from {
    opacity: 1;
    transform: translateX(-50%) scale(1) translateY(0);
  }
  to {
    opacity: 0;
    transform: translateX(-50%) scale(0.95) translateY(4px);
  }
}
@keyframes styles-module__shake___jdbWe {
  0%, 100% {
    transform: translateX(-50%) scale(1) translateY(0) translateX(0);
  }
  20% {
    transform: translateX(-50%) scale(1) translateY(0) translateX(-3px);
  }
  40% {
    transform: translateX(-50%) scale(1) translateY(0) translateX(3px);
  }
  60% {
    transform: translateX(-50%) scale(1) translateY(0) translateX(-2px);
  }
  80% {
    transform: translateX(-50%) scale(1) translateY(0) translateX(2px);
  }
}
.styles-module__popup___IhzrD {
  position: fixed;
  transform: translateX(-50%);
  width: 280px;
  padding: 0.75rem 1rem;
  background: #1a1a1a;
  border-radius: 16px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.08);
  z-index: 100001;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  will-change: transform, opacity;
  opacity: 0;
}
.styles-module__popup___IhzrD.styles-module__enter___L7U7N {
  animation: styles-module__popupEnter___AuQDN 0.2s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}
.styles-module__popup___IhzrD.styles-module__entered___COX-w {
  opacity: 1;
  transform: translateX(-50%) scale(1) translateY(0);
}
.styles-module__popup___IhzrD.styles-module__exit___5eGjE {
  pointer-events: none;
  animation: styles-module__popupExit___JJKQX 0.15s ease-in forwards;
}
.styles-module__popup___IhzrD.styles-module__entered___COX-w.styles-module__shake___jdbWe {
  animation: styles-module__shake___jdbWe 0.25s ease-out;
}

.styles-module__header___wWsSi {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.5625rem;
}

.styles-module__element___fTV2z {
  font-size: 0.75rem;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.5);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.styles-module__headerToggle___WpW0b {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  flex: 1;
  min-width: 0;
  text-align: left;
}
.styles-module__headerToggle___WpW0b .styles-module__element___fTV2z {
  flex: 1;
}

.styles-module__chevron___ZZJlR {
  color: rgba(255, 255, 255, 0.5);
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  flex-shrink: 0;
}
.styles-module__chevron___ZZJlR.styles-module__expanded___2Hxgv {
  transform: rotate(90deg);
}

.styles-module__stylesWrapper___pnHgy {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}
.styles-module__stylesWrapper___pnHgy.styles-module__expanded___2Hxgv {
  grid-template-rows: 1fr;
}

.styles-module__stylesInner___YYZe2 {
  overflow: hidden;
}

.styles-module__stylesBlock___VfQKn {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 0.375rem;
  padding: 0.5rem 0.625rem;
  margin-bottom: 0.5rem;
  font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
  font-size: 0.6875rem;
  line-height: 1.5;
}

.styles-module__styleLine___1YQiD {
  color: rgba(255, 255, 255, 0.85);
  word-break: break-word;
}

.styles-module__styleProperty___84L1i {
  color: #c792ea;
}

.styles-module__styleValue___q51-h {
  color: rgba(255, 255, 255, 0.85);
}

.styles-module__timestamp___Dtpsv {
  font-size: 0.625rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.35);
  font-variant-numeric: tabular-nums;
  margin-left: 0.5rem;
  flex-shrink: 0;
}

.styles-module__quote___mcMmQ {
  font-size: 12px;
  font-style: italic;
  color: rgba(255, 255, 255, 0.6);
  margin-bottom: 0.5rem;
  padding: 0.4rem 0.5rem;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 0.25rem;
  line-height: 1.45;
}

.styles-module__textarea___jrSae {
  box-sizing: border-box;
  width: 100%;
  padding: 0.5rem 0.625rem;
  font-size: 0.8125rem;
  font-family: inherit;
  background: rgba(255, 255, 255, 0.05);
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 8px;
  resize: none;
  outline: none;
  transition: border-color 0.15s ease;
}
.styles-module__textarea___jrSae:focus {
  border-color: var(--agentation-color-blue);
}
.styles-module__textarea___jrSae.styles-module__green___99l3h:focus {
  border-color: var(--agentation-color-green);
}
.styles-module__textarea___jrSae::placeholder {
  color: rgba(255, 255, 255, 0.35);
}
.styles-module__textarea___jrSae::-webkit-scrollbar {
  width: 6px;
}
.styles-module__textarea___jrSae::-webkit-scrollbar-track {
  background: transparent;
}
.styles-module__textarea___jrSae::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 3px;
}

.styles-module__actions___D6x3f {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.375rem;
  margin-top: 0.75rem;
}

.styles-module__sourceAction___EabJb {
  display: block;
  max-width: 100%;
  margin: -2px 0 8px;
  padding: 2px 0;
  background: transparent;
  color: #fff;
  font: inherit;
  font-size: 11px;
  border: 0;
  cursor: pointer;
  opacity: 0.6;
  transition: opacity 0.15s ease;
}
.styles-module__sourceAction___EabJb:hover, .styles-module__sourceAction___EabJb:focus-visible {
  opacity: 1;
}
.styles-module__sourceAction___EabJb:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 3px;
}

.styles-module__light___6AaSQ .styles-module__sourceAction___EabJb {
  color: #111;
}

.styles-module__cancel___hRjnL,
.styles-module__submit___K-mIR,
.styles-module__deleteButton___4VuAE {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 1.875rem;
  padding: 0.375rem 0.875rem;
  font-size: 0.75rem;
  font-weight: 500;
  border-radius: 1rem;
  border: none;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, opacity 0.15s ease;
}

.styles-module__cancel___hRjnL {
  background: transparent;
  color: rgba(255, 255, 255, 0.5);
}
.styles-module__cancel___hRjnL:hover {
  background: rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.8);
}

.styles-module__submit___K-mIR {
  color: white;
}
.styles-module__submit___K-mIR:hover:not(:disabled) {
  filter: brightness(0.9);
}
.styles-module__submit___K-mIR:disabled {
  cursor: not-allowed;
}

.styles-module__deleteWrapper___oSjdo {
  display: flex;
  margin-right: auto;
}

.styles-module__deleteButton___4VuAE {
  background: transparent;
  color: rgba(255, 255, 255, 0.4);
  transition: background-color 0.15s ease, color 0.15s ease, transform 0.1s ease;
}
.styles-module__deleteButton___4VuAE:hover {
  background-color: color-mix(in srgb, var(--agentation-color-red) 25%, transparent);
  color: var(--agentation-color-red);
}
.styles-module__deleteButton___4VuAE:active {
  transform: scale(0.92);
}

.styles-module__light___6AaSQ.styles-module__popup___IhzrD {
  background: #fff;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.12), 0 0 0 1px rgba(0, 0, 0, 0.06);
}
.styles-module__light___6AaSQ .styles-module__element___fTV2z {
  color: rgba(0, 0, 0, 0.6);
}
.styles-module__light___6AaSQ .styles-module__timestamp___Dtpsv {
  color: rgba(0, 0, 0, 0.4);
}
.styles-module__light___6AaSQ .styles-module__chevron___ZZJlR {
  color: rgba(0, 0, 0, 0.4);
}
.styles-module__light___6AaSQ .styles-module__stylesBlock___VfQKn {
  background: rgba(0, 0, 0, 0.03);
}
.styles-module__light___6AaSQ .styles-module__styleLine___1YQiD {
  color: rgba(0, 0, 0, 0.75);
}
.styles-module__light___6AaSQ .styles-module__styleProperty___84L1i {
  color: #7c3aed;
}
.styles-module__light___6AaSQ .styles-module__styleValue___q51-h {
  color: rgba(0, 0, 0, 0.75);
}
.styles-module__light___6AaSQ .styles-module__quote___mcMmQ {
  color: rgba(0, 0, 0, 0.55);
  background: rgba(0, 0, 0, 0.04);
}
.styles-module__light___6AaSQ .styles-module__textarea___jrSae {
  background: rgba(0, 0, 0, 0.03);
  color: #1a1a1a;
  border-color: rgba(0, 0, 0, 0.12);
}
.styles-module__light___6AaSQ .styles-module__textarea___jrSae::placeholder {
  color: rgba(0, 0, 0, 0.4);
}
.styles-module__light___6AaSQ .styles-module__textarea___jrSae::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.15);
}
.styles-module__light___6AaSQ .styles-module__cancel___hRjnL {
  color: rgba(0, 0, 0, 0.5);
}
.styles-module__light___6AaSQ .styles-module__cancel___hRjnL:hover {
  background: rgba(0, 0, 0, 0.06);
  color: rgba(0, 0, 0, 0.75);
}
.styles-module__light___6AaSQ .styles-module__deleteButton___4VuAE {
  color: rgba(0, 0, 0, 0.4);
}
.styles-module__light___6AaSQ .styles-module__deleteButton___4VuAE:hover {
  background-color: color-mix(in srgb, var(--agentation-color-red) 25%, transparent);
  color: var(--agentation-color-red);
}

@media (prefers-reduced-motion: reduce) {
  .styles-module__popup___IhzrD.styles-module__enter___L7U7N, .styles-module__popup___IhzrD.styles-module__exit___5eGjE {
    animation-duration: 1ms;
    animation-delay: 0ms !important;
  }
}
.styles-module__sharedForm___8GvQl {
  --card-motion: 200ms cubic-bezier(0.2, 0.8, 0.2, 1);
  padding: 0.75rem 1rem;
  transition: padding var(--card-motion);
}
.styles-module__sharedForm___8GvQl .styles-module__header___wWsSi {
  transition: margin-bottom var(--card-motion);
}
.styles-module__sharedForm___8GvQl .styles-module__element___fTV2z {
  font-style: italic;
  color: rgba(255, 255, 255, 0.6);
}
.styles-module__sharedForm___8GvQl .styles-module__previewExcerpt___DCOIL {
  display: none;
}
.styles-module__sharedForm___8GvQl .styles-module__headerToggle___WpW0b .styles-module__chevron___ZZJlR {
  opacity: 1;
  margin-left: 0;
  transition: margin-left var(--card-motion), opacity 100ms ease-out, transform var(--card-motion);
}
.styles-module__sharedForm___8GvQl .styles-module__sharedNote___OYVi5 {
  position: relative;
  height: var(--editor-field-height, 57px);
  border-radius: 8px;
  overflow: clip;
  transition: height var(--card-motion);
}
.styles-module__sharedForm___8GvQl .styles-module__sharedNote___OYVi5::before {
  content: "";
  position: absolute;
  inset: 0;
  border: 1px solid var(--field-border, rgba(255, 255, 255, 0.15));
  border-radius: inherit;
  background: rgba(255, 255, 255, 0.05);
  pointer-events: none;
  transition: opacity var(--card-motion), border-color var(--card-motion);
}
.styles-module__sharedForm___8GvQl .styles-module__sharedNoteContent___6q3KD {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: clip;
  transition: width var(--card-motion);
}
.styles-module__sharedForm___8GvQl .styles-module__sharedNote___OYVi5[data-truncated]::after {
  content: "…";
  position: absolute;
  right: 0;
  top: 0;
  color: #fff;
  font-size: 13px;
  line-height: 1.4;
  opacity: 0;
  pointer-events: none;
  transition: opacity 80ms ease-out;
}
.styles-module__sharedForm___8GvQl .styles-module__textarea___jrSae {
  display: block;
  width: calc(280px - 2rem);
  max-width: calc(100vw - 24px - 2rem);
  margin: 0;
  background: transparent !important;
  border-color: transparent !important;
  transform: translate(0, 0);
  transition: transform var(--card-motion), color var(--card-motion);
}
.styles-module__sharedForm___8GvQl .styles-module__sharedExtra___RUBKC, .styles-module__sharedForm___8GvQl .styles-module__sharedActions___6Glpl {
  display: grid;
  grid-template-rows: 1fr;
  opacity: 1;
  transition: grid-template-rows var(--card-motion), opacity 80ms ease-out;
}
.styles-module__sharedForm___8GvQl .styles-module__sharedActions___6Glpl {
  transition-delay: 0ms, 120ms;
}
.styles-module__sharedForm___8GvQl .styles-module__sharedExtraInner___EuUh4 {
  min-height: 0;
  overflow: hidden;
}
.styles-module__sharedForm___8GvQl .styles-module__actions___D6x3f {
  min-height: 0;
  overflow: hidden;
  transition: margin-top var(--card-motion);
}
.styles-module__sharedForm___8GvQl[data-preview] {
  padding: 8px 12px;
}
.styles-module__sharedForm___8GvQl[data-preview] .styles-module__header___wWsSi {
  margin-bottom: 5px;
}
.styles-module__sharedForm___8GvQl[data-preview] .styles-module__previewExcerpt___DCOIL {
  display: inline;
}
.styles-module__sharedForm___8GvQl[data-preview] .styles-module__element___fTV2z {
  line-height: 1.4;
}
.styles-module__sharedForm___8GvQl[data-preview] .styles-module__chevron___ZZJlR {
  opacity: 0;
  margin-left: -18px;
}
.styles-module__sharedForm___8GvQl[data-preview] .styles-module__sharedNote___OYVi5 {
  height: 20.2px;
  border-radius: 0;
}
.styles-module__sharedForm___8GvQl[data-preview] .styles-module__sharedNote___OYVi5::before {
  opacity: 0;
}
.styles-module__sharedForm___8GvQl[data-preview] .styles-module__textarea___jrSae {
  transform: translate(-11px, calc(-9px + (1.4em - 1lh) / 2));
  color: #fff;
  overflow: hidden;
  cursor: default;
}
.styles-module__sharedForm___8GvQl[data-preview] .styles-module__sharedExtra___RUBKC, .styles-module__sharedForm___8GvQl[data-preview] .styles-module__sharedActions___6Glpl {
  grid-template-rows: 0fr;
  opacity: 0;
  transition-delay: 0ms;
}
.styles-module__sharedForm___8GvQl[data-preview] .styles-module__actions___D6x3f {
  margin-top: 0;
}
.styles-module__sharedForm___8GvQl[data-preview] .styles-module__stylesWrapper___pnHgy {
  grid-template-rows: 0fr;
}
.styles-module__sharedForm___8GvQl[data-preview] .styles-module__sharedNote___OYVi5[data-truncated] .styles-module__sharedNoteContent___6q3KD {
  width: calc(100% - 12px);
}
.styles-module__sharedForm___8GvQl[data-preview] .styles-module__sharedNote___OYVi5[data-truncated]::after {
  opacity: 1;
}

.styles-module__light___6AaSQ .styles-module__sharedForm___8GvQl .styles-module__sharedNote___OYVi5::before {
  border-color: var(--field-border, rgba(0, 0, 0, 0.12));
  background: rgba(0, 0, 0, 0.03);
}

.styles-module__light___6AaSQ .styles-module__sharedForm___8GvQl .styles-module__element___fTV2z {
  color: rgba(0, 0, 0, 0.5);
}

.styles-module__light___6AaSQ .styles-module__sharedForm___8GvQl[data-preview] .styles-module__textarea___jrSae, .styles-module__light___6AaSQ .styles-module__sharedForm___8GvQl[data-preview] .styles-module__sharedNote___OYVi5::after {
  color: rgba(0, 0, 0, 0.85);
}

@media (prefers-reduced-motion: reduce) {
  .styles-module__sharedForm___8GvQl {
    --card-motion: 1ms linear;
  }
  .styles-module__sharedForm___8GvQl .styles-module__sharedActions___6Glpl, .styles-module__sharedForm___8GvQl .styles-module__headerToggle___WpW0b .styles-module__chevron___ZZJlR {
    transition: opacity 100ms ease-out;
    transition-delay: 0ms;
  }
}`,Se={popup:"styles-module__popup___IhzrD",enter:"styles-module__enter___L7U7N",entered:"styles-module__entered___COX-w",exit:"styles-module__exit___5eGjE",shake:"styles-module__shake___jdbWe",header:"styles-module__header___wWsSi",element:"styles-module__element___fTV2z",headerToggle:"styles-module__headerToggle___WpW0b",chevron:"styles-module__chevron___ZZJlR",expanded:"styles-module__expanded___2Hxgv",stylesWrapper:"styles-module__stylesWrapper___pnHgy",stylesInner:"styles-module__stylesInner___YYZe2",stylesBlock:"styles-module__stylesBlock___VfQKn",styleLine:"styles-module__styleLine___1YQiD",styleProperty:"styles-module__styleProperty___84L1i",styleValue:"styles-module__styleValue___q51-h",timestamp:"styles-module__timestamp___Dtpsv",quote:"styles-module__quote___mcMmQ",textarea:"styles-module__textarea___jrSae",actions:"styles-module__actions___D6x3f",sourceAction:"styles-module__sourceAction___EabJb",light:"styles-module__light___6AaSQ",cancel:"styles-module__cancel___hRjnL",submit:"styles-module__submit___K-mIR",deleteButton:"styles-module__deleteButton___4VuAE",deleteWrapper:"styles-module__deleteWrapper___oSjdo",sharedForm:"styles-module__sharedForm___8GvQl",previewExcerpt:"styles-module__previewExcerpt___DCOIL",sharedNote:"styles-module__sharedNote___OYVi5",sharedNoteContent:"styles-module__sharedNoteContent___6q3KD",sharedExtra:"styles-module__sharedExtra___RUBKC",sharedActions:"styles-module__sharedActions___6Glpl",sharedExtraInner:"styles-module__sharedExtraInner___EuUh4"},Ls="data-agentation-styles";function Pi(t,n,o){if(!o||!t)return;const s=t.nodeType===9?t.head:t.nodeType===11?t:null;if(!s||typeof s.querySelector!="function"||s.querySelector(`style[${Ls}~="toolbar"], style[${Ls}~="${n}"]`))return;const i=(t.nodeType===9?t:t.ownerDocument).createElement("style");i.setAttribute(Ls,n),i.textContent=o,s.appendChild(i)}function er(t,n){return l.useCallback(o=>{o&&Pi(o.getRootNode(),t,n)},[t,n])}function Zr(t){if(!t)return;const n=o=>o.stopImmediatePropagation();document.addEventListener("focusin",n,!0),document.addEventListener("focusout",n,!0);try{t.focus({preventScroll:!0})}finally{document.removeEventListener("focusin",n,!0),document.removeEventListener("focusout",n,!0)}}var Ai=l.forwardRef(function({element:n,timestamp:o,selectedText:s,placeholder:r="What should change?",initialValue:i="",submitLabel:a="Add",onSubmit:h,onCancel:d,onDelete:y,onOpenSource:p,allowEmpty:f=!1,accentColor:b="#3c82f7",computedStyles:R,disabled:v=!1,preview:D=!1,resetOnPreview:w=!0,variant:N="popup"},G){const M=N==="card",[A,Me]=l.useState(i),[Ne,U]=l.useState(!1),[Oe,F]=l.useState(!1),me=l.useRef(null),ne=l.useRef(null),z=s?` "${s.slice(0,30)}${s.length>30?"...":""}"`:"";l.useLayoutEffect(()=>{const V=ne.current,oe=me.current;if(!M||!V||!oe)return;const ot=()=>{V.style.setProperty("--editor-field-height",`${oe.offsetHeight}px`)};if(ot(),"CanvasRenderingContext2D"in window){const Fe=document.createElement("canvas").getContext("2d");if(Fe){const Re=getComputedStyle(oe).fontFamily;Fe.font=`13px ${Re}`;const Ze=Fe.measureText(i.replace(/\s+/g," ")).width;Fe.font=`italic 12px ${Re}`;const ht=Fe.measureText(n+z).width,kt=Math.min(200,Math.max(120,Math.ceil(Math.max(Ze,ht))+24));V.closest("[data-annotation-card]")?.style.setProperty("--preview-width",`${kt}px`);const xe=V.querySelector("[data-shared-note]");xe&&xe.toggleAttribute("data-truncated",Ze>kt-24)}}const $e=typeof ResizeObserver<"u"?new ResizeObserver(ot):null;return $e?.observe(oe),()=>$e?.disconnect()},[M,n,i,z]),l.useLayoutEffect(()=>{D&&w&&(Me(i),F(!1),me.current&&(me.current.scrollTop=0,me.current.scrollLeft=0))},[D,w,i]),l.useImperativeHandle(G,()=>({focus(){const V=me.current;Zr(V),V&&(V.selectionStart=V.selectionEnd=V.value.length,V.scrollTop=M?0:V.scrollHeight)}}),[M]);const ve=l.useCallback(()=>{v||!A.trim()&&!f||h(A.trim())},[v,A,f,h]),Q=V=>{V.stopPropagation(),!V.nativeEvent.isComposing&&(V.key==="Enter"&&!V.shiftKey&&(V.preventDefault(),ve()),V.key==="Escape"&&d())};return e.jsxs("div",{ref:ne,className:M?Se.sharedForm:void 0,style:M?void 0:{display:"contents"},"data-annotation-editor":!0,"data-preview":D||void 0,children:[e.jsxs("div",{className:Se.header,"data-editor-heading":!0,children:[R&&Object.keys(R).length>0?e.jsxs("button",{className:Se.headerToggle,onClick:()=>{const V=Oe;F(!Oe),V&&ze(()=>Zr(me.current),0)},type:"button",children:[e.jsx("svg",{className:`${Se.chevron} ${Oe?Se.expanded:""}`,width:"14",height:"14",viewBox:"0 0 14 14",fill:"none",xmlns:"http://www.w3.org/2000/svg",children:e.jsx("path",{d:"M5.5 10.25L9 7.25L5.75 4",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"})}),e.jsxs("span",{className:Se.element,children:[n,M&&z&&e.jsx("span",{className:Se.previewExcerpt,children:z})]})]}):e.jsxs("span",{className:Se.element,children:[n,M&&z&&e.jsx("span",{className:Se.previewExcerpt,children:z})]}),o&&e.jsx("span",{className:Se.timestamp,children:o})]}),p&&e.jsx("div",{className:M?Se.sharedExtra:void 0,style:M?void 0:{display:"contents"},children:e.jsx("div",{className:M?Se.sharedExtraInner:void 0,style:M?void 0:{display:"contents"},children:e.jsx("button",{type:"button",className:Se.sourceAction,onClick:p,children:"Open in editor"})})}),R&&Object.keys(R).length>0&&e.jsx("div",{className:`${Se.stylesWrapper} ${Oe?Se.expanded:""}`,children:e.jsx("div",{className:Se.stylesInner,children:e.jsx("div",{className:Se.stylesBlock,children:Object.entries(R).map(([V,oe])=>e.jsxs("div",{className:Se.styleLine,children:[e.jsx("span",{className:Se.styleProperty,children:V.replace(/([A-Z])/g,"-$1").toLowerCase()}),": ",e.jsx("span",{className:Se.styleValue,children:oe}),";"]},V))})})}),s&&e.jsx("div",{className:M?Se.sharedExtra:void 0,style:M?void 0:{display:"contents"},children:e.jsx("div",{className:M?Se.sharedExtraInner:void 0,style:M?void 0:{display:"contents"},children:e.jsxs("div",{className:Se.quote,children:["“",s.slice(0,80),s.length>80?"...":"","”"]})})}),e.jsx("div",{"data-shared-note":!0,className:M?Se.sharedNote:void 0,style:M?{"--field-border":Ne?b:void 0}:{display:"contents"},children:e.jsx("div",{className:M?Se.sharedNoteContent:void 0,style:M?void 0:{display:"contents"},children:e.jsx("textarea",{ref:me,className:Se.textarea,readOnly:D,"aria-hidden":D,style:M?void 0:{borderColor:Ne?b:void 0},placeholder:r,value:D?A.replace(/\s+/g," "):A,onChange:V=>Me(V.target.value),onFocus:()=>U(!0),onBlur:()=>U(!1),rows:2,onKeyDown:Q})})}),e.jsx("div",{"data-editor-actions":!0,className:M?Se.sharedActions:void 0,style:M?void 0:{display:"contents"},children:e.jsxs("div",{className:Se.actions,children:[y&&e.jsx("div",{className:Se.deleteWrapper,children:e.jsx("button",{className:Se.deleteButton,onClick:y,type:"button","aria-label":"Delete annotation",children:"Delete"})}),e.jsx("button",{className:Se.cancel,onClick:d,children:"Cancel"}),e.jsx("button",{className:Se.submit,style:{backgroundColor:b,opacity:A.trim()||f?1:.4},onClick:ve,disabled:v||!A.trim()&&!f,children:a})]})})]})}),tr=l.forwardRef(function({element:n,timestamp:o,selectedText:s,placeholder:r="What should change?",initialValue:i="",submitLabel:a="Add",onSubmit:h,onCancel:d,onDelete:y,onOpenSource:p,allowEmpty:f=!1,style:b,accentColor:R="#3c82f7",isExiting:v=!1,onExitComplete:D,lightMode:w=!1,computedStyles:N},G){const[M,A]=l.useState(!1),[Me,Ne]=l.useState("initial"),U=l.useRef(null),Oe=l.useRef(null);l.useEffect(()=>{Pi(Oe.current?.getRootNode(),"annotation-popup",Bi)},[]);const F=l.useRef(null);l.useEffect(()=>{const Q=ze(()=>{Ne(V=>V==="initial"?"enter":V)},0);return()=>{clearTimeout(Q),F.current&&clearTimeout(F.current)}},[]),l.useEffect(()=>{if(v)return;const Q=ze(()=>U.current?.focus(),50);return()=>clearTimeout(Q)},[v]);const me=l.useCallback(()=>{F.current&&clearTimeout(F.current),A(!0),F.current=ze(()=>{A(!1),U.current?.focus()},250)},[]);l.useImperativeHandle(G,()=>({shake:me}),[me]);const ne=l.useCallback(()=>{if(D){d();return}Ne("exit")},[d,D]),z=v?"exit":Me;Zs(Oe,z==="exit",()=>{v?D?.():d()});const ve=[Se.popup,w?Se.light:"",z==="enter"?Se.enter:"",z==="entered"?Se.entered:"",z==="exit"?Se.exit:"",M&&z!=="exit"?Se.shake:""].filter(Boolean).join(" ");return e.jsx("div",{ref:Oe,className:ve,"data-annotation-popup":!0,style:b,onAnimationEnd:Q=>{Q.target===Q.currentTarget&&Q.animationName.includes("popupEnter")&&!v&&Ne("entered")},onKeyDownCapture:Q=>{Q.key!=="Escape"||Q.nativeEvent.isComposing||(Q.preventDefault(),Q.stopPropagation(),ne())},onClick:Q=>Q.stopPropagation(),children:e.jsx(Ai,{ref:U,element:n,timestamp:o,selectedText:s,placeholder:r,initialValue:i,submitLabel:a,onSubmit:h,onCancel:ne,onDelete:y,onOpenSource:p,allowEmpty:f,accentColor:R,computedStyles:N,disabled:z==="exit"})})}),os=`.icon-transitions-module__iconState___uqK9J {
  transition: opacity 0.2s ease, transform 0.2s ease;
  transform-origin: center;
}

.icon-transitions-module__iconStateFast___HxlMm {
  transition: opacity 0.15s ease, transform 0.15s ease;
  transform-origin: center;
}

.icon-transitions-module__iconFade___nPwXg {
  transition: opacity 0.2s ease;
}

.icon-transitions-module__iconFadeFast___Ofb2t {
  transition: opacity 0.15s ease;
}

.icon-transitions-module__visible___PlHsU {
  opacity: 1 !important;
}

.icon-transitions-module__visibleScaled___8Qog- {
  opacity: 1 !important;
  transform: scale(1);
}

.icon-transitions-module__hidden___ETykt {
  opacity: 0 !important;
}

.icon-transitions-module__hiddenScaled___JXn-m {
  opacity: 0 !important;
  transform: scale(0.8);
}

.icon-transitions-module__sending___uaLN- {
  opacity: 0.5 !important;
  transform: scale(0.8);
}`,tt={iconState:"icon-transitions-module__iconState___uqK9J",iconStateFast:"icon-transitions-module__iconStateFast___HxlMm",iconFade:"icon-transitions-module__iconFade___nPwXg",iconFadeFast:"icon-transitions-module__iconFadeFast___Ofb2t",visible:"icon-transitions-module__visible___PlHsU",visibleScaled:"icon-transitions-module__visibleScaled___8Qog-",hidden:"icon-transitions-module__hidden___ETykt",hiddenScaled:"icon-transitions-module__hiddenScaled___JXn-m",sending:"icon-transitions-module__sending___uaLN-"},Kl=({size:t=16})=>e.jsx("svg",{width:t,height:t,viewBox:"0 0 16 16",fill:"none",children:e.jsx("path",{d:"M8 3v10M3 8h10",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round"})}),Jl=({size:t=20,...n})=>e.jsxs("svg",{width:t,height:t,viewBox:"0 0 20 20",fill:"none",xmlns:"http://www.w3.org/2000/svg",...n,children:[e.jsx("circle",{cx:"10",cy:"10",r:"5.375",stroke:"currentColor",strokeWidth:"1.25"}),e.jsx("path",{d:"M8.5 8.5C8.73 7.85 9.31 7.49 10 7.5C10.86 7.51 11.5 8.13 11.5 9C11.5 10.08 10 10.5 10 10.5V10.75",stroke:"currentColor",strokeWidth:"1.25",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("circle",{cx:"10",cy:"12.625",r:"0.625",fill:"currentColor"})]}),Zl=({size:t=24,copied:n=!1,tint:o})=>e.jsxs("svg",{ref:er("icon-transitions",os),width:t,height:t,viewBox:"0 0 24 24",fill:"none",style:o?{color:o,transition:"color 0.3s ease"}:void 0,children:[e.jsxs("g",{className:`${tt.iconState} ${n?tt.hiddenScaled:tt.visibleScaled}`,children:[e.jsx("path",{d:"M4.75 11.25C4.75 10.4216 5.42157 9.75 6.25 9.75H12.75C13.5784 9.75 14.25 10.4216 14.25 11.25V17.75C14.25 18.5784 13.5784 19.25 12.75 19.25H6.25C5.42157 19.25 4.75 18.5784 4.75 17.75V11.25Z",stroke:"currentColor",strokeWidth:"1.5"}),e.jsx("path",{d:"M17.25 14.25H17.75C18.5784 14.25 19.25 13.5784 19.25 12.75V6.25C19.25 5.42157 18.5784 4.75 17.75 4.75H11.25C10.4216 4.75 9.75 5.42157 9.75 6.25V6.75",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round"})]}),e.jsxs("g",{className:`${tt.iconState} ${n?tt.visibleScaled:tt.hiddenScaled}`,children:[e.jsx("path",{d:"M12 20C7.58172 20 4 16.4182 4 12C4 7.58172 7.58172 4 12 4C16.4182 4 20 7.58172 20 12C20 16.4182 16.4182 20 12 20Z",stroke:"var(--agentation-color-green)",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("path",{d:"M15 10L11 14.25L9.25 12.25",stroke:"var(--agentation-color-green)",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"})]})]}),ea=({size:t=24,state:n="idle"})=>{const o=n==="idle",s=n==="sent",r=n==="failed",i=n==="sending";return e.jsxs("svg",{width:t,height:t,viewBox:"0 0 24 24",fill:"none",children:[e.jsx("g",{className:`${tt.iconStateFast} ${o?tt.visibleScaled:i?tt.sending:tt.hiddenScaled}`,children:e.jsx("path",{d:"M9.875 14.125L12.3506 19.6951C12.7184 20.5227 13.9091 20.4741 14.2083 19.6193L18.8139 6.46032C19.0907 5.6695 18.3305 4.90933 17.5397 5.18611L4.38072 9.79174C3.52589 10.0909 3.47731 11.2816 4.30494 11.6494L9.875 14.125ZM9.875 14.125L13.375 10.625",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"})}),e.jsxs("g",{className:`${tt.iconStateFast} ${s?tt.visibleScaled:tt.hiddenScaled}`,children:[e.jsx("path",{d:"M12 20C7.58172 20 4 16.4182 4 12C4 7.58172 7.58172 4 12 4C16.4182 4 20 7.58172 20 12C20 16.4182 16.4182 20 12 20Z",stroke:"var(--agentation-color-green)",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("path",{d:"M15 10L11 14.25L9.25 12.25",stroke:"var(--agentation-color-green)",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"})]}),e.jsxs("g",{className:`${tt.iconStateFast} ${r?tt.visibleScaled:tt.hiddenScaled}`,children:[e.jsx("path",{d:"M12 20C7.58172 20 4 16.4182 4 12C4 7.58172 7.58172 4 12 4C16.4182 4 20 7.58172 20 12C20 16.4182 16.4182 20 12 20Z",stroke:"var(--agentation-color-red)",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("path",{d:"M12 8V12",stroke:"var(--agentation-color-red)",strokeWidth:"1.5",strokeLinecap:"round"}),e.jsx("circle",{cx:"12",cy:"15",r:"0.5",fill:"var(--agentation-color-red)",stroke:"var(--agentation-color-red)",strokeWidth:"1"})]})]})},ta=({size:t=24,isOpen:n=!0})=>e.jsxs("svg",{ref:er("icon-transitions",os),width:t,height:t,viewBox:"0 0 24 24",fill:"none",children:[e.jsxs("g",{className:`${tt.iconFade} ${n?tt.visible:tt.hidden}`,children:[e.jsx("path",{d:"M3.91752 12.7539C3.65127 12.2996 3.65037 11.7515 3.9149 11.2962C4.9042 9.59346 7.72688 5.49994 12 5.49994C16.2731 5.49994 19.0958 9.59346 20.0851 11.2962C20.3496 11.7515 20.3487 12.2996 20.0825 12.7539C19.0908 14.4459 16.2694 18.4999 12 18.4999C7.73064 18.4999 4.90918 14.4459 3.91752 12.7539Z",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("path",{d:"M12 14.8261C13.5608 14.8261 14.8261 13.5608 14.8261 12C14.8261 10.4392 13.5608 9.17392 12 9.17392C10.4392 9.17392 9.17391 10.4392 9.17391 12C9.17391 13.5608 10.4392 14.8261 12 14.8261Z",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"})]}),e.jsxs("g",{className:`${tt.iconFade} ${n?tt.hidden:tt.visible}`,children:[e.jsx("path",{d:"M18.6025 9.28503C18.9174 8.9701 19.4364 8.99481 19.7015 9.35271C20.1484 9.95606 20.4943 10.507 20.7342 10.9199C21.134 11.6086 21.1329 12.4454 20.7303 13.1328C20.2144 14.013 19.2151 15.5225 17.7723 16.8193C16.3293 18.1162 14.3852 19.2497 12.0008 19.25C11.4192 19.25 10.8638 19.1823 10.3355 19.0613C9.77966 18.934 9.63498 18.2525 10.0382 17.8493C10.2412 17.6463 10.5374 17.573 10.8188 17.6302C11.1993 17.7076 11.5935 17.75 12.0008 17.75C13.8848 17.7497 15.4867 16.8568 16.7693 15.7041C18.0522 14.5511 18.9606 13.1867 19.4363 12.375C19.5656 12.1543 19.5659 11.8943 19.4373 11.6729C19.2235 11.3049 18.921 10.8242 18.5364 10.3003C18.3085 9.98991 18.3302 9.5573 18.6025 9.28503ZM12.0008 4.75C12.5814 4.75006 13.1358 4.81803 13.6632 4.93953C14.2182 5.06741 14.362 5.74812 13.9593 6.15091C13.7558 6.35435 13.4589 6.42748 13.1771 6.36984C12.7983 6.29239 12.4061 6.25006 12.0008 6.25C10.1167 6.25 8.51415 7.15145 7.23028 8.31543C5.94678 9.47919 5.03918 10.8555 4.56426 11.6729C4.43551 11.8945 4.43582 12.1542 4.56524 12.375C4.77587 12.7343 5.07189 13.2012 5.44718 13.7105C5.67623 14.0213 5.65493 14.4552 5.38193 14.7282C5.0671 15.0431 4.54833 15.0189 4.28292 14.6614C3.84652 14.0736 3.50813 13.5369 3.27129 13.1328C2.86831 12.4451 2.86717 11.6088 3.26739 10.9199C3.78185 10.0345 4.77959 8.51239 6.22247 7.2041C7.66547 5.89584 9.61202 4.75 12.0008 4.75Z",fill:"currentColor"}),e.jsx("path",{d:"M5 19L19 5",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round"})]})]}),na=({size:t=24,isPaused:n=!1})=>e.jsxs("svg",{ref:er("icon-transitions",os),width:t,height:t,viewBox:"0 0 24 24",fill:"none",children:[e.jsxs("g",{className:`${tt.iconFadeFast} ${n?tt.hidden:tt.visible}`,children:[e.jsx("path",{d:"M8 6L8 18",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round"}),e.jsx("path",{d:"M16 18L16 6",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round"})]}),e.jsx("path",{className:`${tt.iconFadeFast} ${n?tt.visible:tt.hidden}`,d:"M17.75 10.701C18.75 11.2783 18.75 12.7217 17.75 13.299L8.75 18.4952C7.75 19.0725 6.5 18.3509 6.5 17.1962L6.5 6.80384C6.5 5.64914 7.75 4.92746 8.75 5.50481L17.75 10.701Z",stroke:"currentColor",strokeWidth:"1.5"})]}),oa=({size:t=16})=>e.jsxs("svg",{width:t,height:t,viewBox:"0 0 24 24",fill:"none",children:[e.jsx("path",{d:"M10.6504 5.81117C10.9939 4.39628 13.0061 4.39628 13.3496 5.81117C13.5715 6.72517 14.6187 7.15891 15.4219 6.66952C16.6652 5.91193 18.0881 7.33479 17.3305 8.57815C16.8411 9.38134 17.2748 10.4285 18.1888 10.6504C19.6037 10.9939 19.6037 13.0061 18.1888 13.3496C17.2748 13.5715 16.8411 14.6187 17.3305 15.4219C18.0881 16.6652 16.6652 18.0881 15.4219 17.3305C14.6187 16.8411 13.5715 17.2748 13.3496 18.1888C13.0061 19.6037 10.9939 19.6037 10.6504 18.1888C10.4285 17.2748 9.38135 16.8411 8.57815 17.3305C7.33479 18.0881 5.91193 16.6652 6.66952 15.4219C7.15891 14.6187 6.72517 13.5715 5.81117 13.3496C4.39628 13.0061 4.39628 10.9939 5.81117 10.6504C6.72517 10.4285 7.15891 9.38134 6.66952 8.57815C5.91193 7.33479 7.33479 5.91192 8.57815 6.66952C9.38135 7.15891 10.4285 6.72517 10.6504 5.81117Z",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("circle",{cx:"12",cy:"12",r:"2.5",stroke:"currentColor",strokeWidth:"1.5"})]}),sa=({size:t=16})=>e.jsx("svg",{width:t,height:t,viewBox:"0 0 24 24",fill:"none",children:e.jsx("path",{d:"M13.5 4C14.7426 4 15.75 5.00736 15.75 6.25V7H18.5C18.9142 7 19.25 7.33579 19.25 7.75C19.25 8.16421 18.9142 8.5 18.5 8.5H17.9678L17.6328 16.2217C17.61 16.7475 17.5912 17.1861 17.5469 17.543C17.5015 17.9087 17.4225 18.2506 17.2461 18.5723C16.9747 19.0671 16.5579 19.4671 16.0518 19.7168C15.7227 19.8791 15.3772 19.9422 15.0098 19.9717C14.6514 20.0004 14.2126 20 13.6865 20H10.3135C9.78735 20 9.34856 20.0004 8.99023 19.9717C8.62278 19.9422 8.27729 19.8791 7.94824 19.7168C7.44205 19.4671 7.02532 19.0671 6.75391 18.5723C6.57751 18.2506 6.49853 17.9087 6.45312 17.543C6.40883 17.1861 6.39005 16.7475 6.36719 16.2217L6.03223 8.5H5.5C5.08579 8.5 4.75 8.16421 4.75 7.75C4.75 7.33579 5.08579 7 5.5 7H8.25V6.25C8.25 5.00736 9.25736 4 10.5 4H13.5ZM7.86621 16.1562C7.89013 16.7063 7.90624 17.0751 7.94141 17.3584C7.97545 17.6326 8.02151 17.7644 8.06934 17.8516C8.19271 18.0763 8.38239 18.2577 8.6123 18.3711C8.70153 18.4151 8.83504 18.4545 9.11035 18.4766C9.39482 18.4994 9.76335 18.5 10.3135 18.5H13.6865C14.2367 18.5 14.6052 18.4994 14.8896 18.4766C15.165 18.4545 15.2985 18.4151 15.3877 18.3711C15.6176 18.2577 15.8073 18.0763 15.9307 17.8516C15.9785 17.7644 16.0245 17.6326 16.0586 17.3584C16.0938 17.0751 16.1099 16.7063 16.1338 16.1562L16.4668 8.5H7.5332L7.86621 16.1562ZM9.97656 10.75C10.3906 10.7371 10.7371 11.0626 10.75 11.4766L10.875 15.4766C10.8879 15.8906 10.5624 16.2371 10.1484 16.25C9.73443 16.2629 9.38794 15.9374 9.375 15.5234L9.25 11.5234C9.23706 11.1094 9.56255 10.7629 9.97656 10.75ZM14.0244 10.75C14.4384 10.7635 14.7635 11.1105 14.75 11.5244L14.6201 15.5244C14.6066 15.9384 14.2596 16.2634 13.8457 16.25C13.4317 16.2365 13.1067 15.8896 13.1201 15.4756L13.251 11.4756C13.2645 11.0617 13.6105 10.7366 14.0244 10.75ZM10.5 5.5C10.0858 5.5 9.75 5.83579 9.75 6.25V7H14.25V6.25C14.25 5.83579 13.9142 5.5 13.5 5.5H10.5Z",fill:"currentColor"})}),ra=({size:t=16})=>e.jsxs("svg",{width:t,height:t,viewBox:"0 0 24 24",fill:"none",children:[e.jsxs("g",{clipPath:"url(#clip0_2_53)",children:[e.jsx("path",{d:"M16.25 16.25L7.75 7.75",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("path",{d:"M7.75 16.25L16.25 7.75",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"})]}),e.jsx("defs",{children:e.jsx("clipPath",{id:"clip0_2_53",children:e.jsx("rect",{width:"24",height:"24",fill:"white"})})})]}),ia=({size:t=16})=>e.jsxs("svg",{width:t,height:t,viewBox:"0 0 20 20",fill:"none",children:[e.jsx("path",{d:"M9.99999 12.7082C11.4958 12.7082 12.7083 11.4956 12.7083 9.99984C12.7083 8.50407 11.4958 7.2915 9.99999 7.2915C8.50422 7.2915 7.29166 8.50407 7.29166 9.99984C7.29166 11.4956 8.50422 12.7082 9.99999 12.7082Z",stroke:"currentColor",strokeWidth:"1.25",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("path",{d:"M10 3.9585V5.05698",stroke:"currentColor",strokeWidth:"1.25",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("path",{d:"M10 14.9429V16.0414",stroke:"currentColor",strokeWidth:"1.25",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("path",{d:"M5.7269 5.72656L6.50682 6.50649",stroke:"currentColor",strokeWidth:"1.25",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("path",{d:"M13.4932 13.4932L14.2731 14.2731",stroke:"currentColor",strokeWidth:"1.25",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("path",{d:"M3.95834 10H5.05683",stroke:"currentColor",strokeWidth:"1.25",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("path",{d:"M14.9432 10H16.0417",stroke:"currentColor",strokeWidth:"1.25",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("path",{d:"M5.7269 14.2731L6.50682 13.4932",stroke:"currentColor",strokeWidth:"1.25",strokeLinecap:"round",strokeLinejoin:"round"}),e.jsx("path",{d:"M13.4932 6.50649L14.2731 5.72656",stroke:"currentColor",strokeWidth:"1.25",strokeLinecap:"round",strokeLinejoin:"round"})]}),la=({size:t=16})=>e.jsx("svg",{width:t,height:t,viewBox:"0 0 20 20",fill:"none",children:e.jsx("path",{d:"M15.5 10.4955C15.4037 11.5379 15.0124 12.5314 14.3721 13.3596C13.7317 14.1878 12.8688 14.8165 11.8841 15.1722C10.8995 15.5278 9.83397 15.5957 8.81217 15.3679C7.79038 15.1401 6.8546 14.6259 6.11434 13.8857C5.37408 13.1454 4.85995 12.2096 4.63211 11.1878C4.40427 10.166 4.47215 9.10048 4.82781 8.11585C5.18346 7.13123 5.81218 6.26825 6.64039 5.62791C7.4686 4.98756 8.46206 4.59634 9.5045 4.5C8.89418 5.32569 8.60049 6.34302 8.67685 7.36695C8.75321 8.39087 9.19454 9.35339 9.92058 10.0794C10.6466 10.8055 11.6091 11.2468 12.6331 11.3231C13.657 11.3995 14.6743 11.1058 15.5 10.4955Z",stroke:"currentColor",strokeWidth:"1.13793",strokeLinecap:"round",strokeLinejoin:"round"})}),aa=({size:t=16})=>e.jsx("svg",{width:t,height:t,viewBox:"0 0 16 16",fill:"none",xmlns:"http://www.w3.org/2000/svg",children:e.jsx("path",{d:"M11.3799 6.9572L9.05645 4.63375M11.3799 6.9572L6.74949 11.5699C6.61925 11.6996 6.45577 11.791 6.277 11.8339L4.29549 12.3092C3.93194 12.3964 3.60478 12.0683 3.69297 11.705L4.16585 9.75693C4.20893 9.57947 4.29978 9.4172 4.42854 9.28771L9.05645 4.63375M11.3799 6.9572L12.3455 5.98759C12.9839 5.34655 12.9839 4.31002 12.3455 3.66897C11.7033 3.02415 10.6594 3.02415 10.0172 3.66897L9.06126 4.62892L9.05645 4.63375",stroke:"currentColor",strokeWidth:"0.9",strokeLinecap:"round",strokeLinejoin:"round"})}),ca=({size:t=16})=>e.jsx("svg",{width:t,height:t,viewBox:"0 0 16 16",fill:"none",xmlns:"http://www.w3.org/2000/svg",children:e.jsx("path",{d:"M8.5 3.5L4 8L8.5 12.5",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"})}),da=({size:t=24})=>e.jsxs("svg",{width:t,height:t,viewBox:"0 0 24 24",fill:"none",children:[e.jsx("rect",{x:"3",y:"3",width:"18",height:"18",rx:"2",stroke:"currentColor",strokeWidth:"1.5"}),e.jsx("line",{x1:"3",y1:"9",x2:"21",y2:"9",stroke:"currentColor",strokeWidth:"1.5"}),e.jsx("line",{x1:"9",y1:"9",x2:"9",y2:"21",stroke:"currentColor",strokeWidth:"1.5"})]}),_a=({content:t,children:n,...o})=>{const[s,r]=l.useState(!1),[i,a]=l.useState(!1),[h,d]=l.useState({top:0,right:0}),y=l.useRef(null),p=l.useRef(null),f=l.useRef(null),b=()=>{if(y.current){const D=y.current.getBoundingClientRect();d({top:D.top+D.height/2,right:window.innerWidth-D.left+8})}},R=()=>{a(!0),f.current&&(clearTimeout(f.current),f.current=null),b(),p.current=ze(()=>{r(!0)},500)},v=()=>{p.current&&(clearTimeout(p.current),p.current=null),r(!1),f.current=ze(()=>{a(!1)},150)};return l.useEffect(()=>()=>{p.current&&clearTimeout(p.current),f.current&&clearTimeout(f.current)},[]),e.jsxs(e.Fragment,{children:[e.jsx("span",{ref:y,onMouseEnter:R,onMouseLeave:v,...o,children:n}),i&&Vs.createPortal(e.jsx("div",{"data-feedback-toolbar":!0,style:{position:"fixed",top:h.top,right:h.right,transform:"translateY(-50%)",padding:"6px 10px",background:"#383838",color:"rgba(255, 255, 255, 0.7)",fontSize:"11px",fontWeight:400,lineHeight:"14px",borderRadius:"10px",width:"180px",textAlign:"left",zIndex:100020,pointerEvents:"none",boxShadow:"0px 1px 8px rgba(0, 0, 0, 0.28)",opacity:s?1:0,transition:"opacity 0.15s ease"},children:t}),document.body)]})},ua=`.styles-module__tooltip___mcXL2 {
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: help;
}

.styles-module__tooltipIcon___Nq2nD {
  transform: translateY(0.5px);
  color: #fff;
  opacity: 0.2;
  transition: opacity 0.15s ease;
  will-change: transform;
}
.styles-module__tooltip___mcXL2:hover .styles-module__tooltipIcon___Nq2nD {
  opacity: 0.5;
}
[data-agentation-theme=light] .styles-module__tooltipIcon___Nq2nD {
  color: #000;
}`,ei={tooltip:"styles-module__tooltip___mcXL2",tooltipIcon:"styles-module__tooltipIcon___Nq2nD"},$n=({content:t})=>e.jsx(_a,{className:ei.tooltip,content:t,children:e.jsx(Jl,{className:ei.tooltipIcon})}),ha=`.styles-module__toolbar___wNsdK svg[fill=none],
.styles-module__markersLayer___-25j1 svg[fill=none],
.styles-module__fixedMarkersLayer___ffyX6 svg[fill=none] {
  fill: none !important;
}
.styles-module__toolbar___wNsdK svg[fill=none] :not([fill]),
.styles-module__markersLayer___-25j1 svg[fill=none] :not([fill]),
.styles-module__fixedMarkersLayer___ffyX6 svg[fill=none] :not([fill]) {
  fill: none !important;
}

.styles-module__controlsContent___9GJWU :where(button, input, select, textarea, label) {
  background: unset;
  border: unset;
  border-radius: unset;
  padding: unset;
  margin: unset;
  color: unset;
  font-family: unset;
  font-weight: unset;
  font-style: unset;
  line-height: unset;
  letter-spacing: unset;
  text-transform: unset;
  text-decoration: unset;
  box-shadow: unset;
  outline: unset;
}

@keyframes styles-module__toolbarEnter___u8RRu {
  from {
    opacity: 0;
    transform: scale(0.5) rotate(90deg);
  }
  to {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
}
@keyframes styles-module__toolbarHide___y8kaT {
  from {
    opacity: 1;
    transform: scale(1);
  }
  to {
    opacity: 0;
    transform: scale(0.8);
  }
}
@keyframes styles-module__badgeEnter___mVQLj {
  from {
    opacity: 0;
    transform: scale(0);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
@keyframes styles-module__scaleIn___c-r1K {
  from {
    opacity: 0;
    transform: scale(0.85);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
@keyframes styles-module__scaleOut___Wctwz {
  from {
    opacity: 1;
    transform: scale(1);
  }
  to {
    opacity: 0;
    transform: scale(0.85);
  }
}
@keyframes styles-module__slideUp___kgD36 {
  from {
    opacity: 0;
    transform: scale(0.85) translateY(8px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}
@keyframes styles-module__slideDown___zcdje {
  from {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
  to {
    opacity: 0;
    transform: scale(0.85) translateY(8px);
  }
}
@keyframes styles-module__fadeIn___b9qmf {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes styles-module__fadeOut___6Ut6- {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
@keyframes styles-module__hoverHighlightIn___6WYHY {
  from {
    opacity: 0;
    transform: scale(0.98);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
@keyframes styles-module__hoverTooltipIn___FYGQx {
  from {
    opacity: 0;
    transform: scale(0.95) translateY(4px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}
.styles-module__disableTransitions___EopxO :is(*, *::before, *::after) {
  transition: none !important;
}

:host {
  /* Set here rather than inline so a consumer className rule can still hide the toolbar. */
  display: contents;
  position: fixed;
  top: auto;
  left: auto;
  bottom: 1.25rem;
  right: 1.25rem;
  z-index: 100000;
}

.styles-module__positionContext___AZFHE,
.styles-module__toolbar___wNsdK {
  position: inherit;
  top: inherit;
  left: inherit;
  bottom: inherit;
  right: inherit;
  z-index: inherit;
}

.styles-module__toolbar___wNsdK {
  width: 337px;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  pointer-events: none;
  transition: left 0.36s cubic-bezier(0.19, 1, 0.22, 1), top 0s, right 0s, bottom 0s;
}
.styles-module__toolbar___wNsdK[data-dragging=true] {
  transition: none;
}

.styles-module__toolbarContainer___dIhma {
  position: relative;
  -webkit-user-select: none;
  user-select: none;
  margin-left: auto;
  align-self: flex-end;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a1a1a;
  color: #fff;
  border: none;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2), 0 4px 16px rgba(0, 0, 0, 0.1);
  pointer-events: auto;
  transition: width 0.36s cubic-bezier(0.19, 1, 0.22, 1), transform 0.36s cubic-bezier(0.19, 1, 0.22, 1);
}
.styles-module__toolbarContainer___dIhma.styles-module__entrance___sgHd8 {
  animation: styles-module__toolbarEnter___u8RRu 0.5s cubic-bezier(0.34, 1.2, 0.64, 1) forwards;
}
.styles-module__toolbarContainer___dIhma.styles-module__hiding___1td44 {
  animation: styles-module__toolbarHide___y8kaT 0.4s cubic-bezier(0.4, 0, 1, 1) forwards;
  pointer-events: none;
}
.styles-module__toolbarContainer___dIhma.styles-module__collapsed___Rydsn {
  width: 44px;
  height: 44px;
  border-radius: 22px;
  padding: 0;
  cursor: pointer;
}
.styles-module__toolbarContainer___dIhma.styles-module__collapsed___Rydsn:hover {
  background: #2a2a2a;
}
.styles-module__toolbarContainer___dIhma.styles-module__collapsed___Rydsn:active {
  transform: scale(0.95);
}
.styles-module__toolbarContainer___dIhma.styles-module__expanded___ofKPx {
  height: 44px;
  border-radius: 22px;
  padding: 5px;
  width: 297px;
}
.styles-module__toolbarContainer___dIhma.styles-module__expanded___ofKPx.styles-module__serverConnected___Gfbou {
  width: 337px;
}

@media (prefers-reduced-motion: reduce) {
  .styles-module__toolbar___wNsdK,
  .styles-module__toolbarContainer___dIhma {
    transition: none;
  }
}
.styles-module__buttonWrapper___rBcdv.styles-module__toggleWrapper___7N0-q {
  position: absolute;
  top: 0;
  right: 0;
  width: 44px;
  height: 44px;
}

.styles-module__togglePlaceholder___wnqrL {
  width: 34px;
  flex: 0 0 34px;
  height: 34px;
}

.styles-module__toggleContent___0yfyP {
  position: absolute;
  top: 0;
  right: 0;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  padding: 0;
  margin: 0;
  background: transparent;
  color: #fff;
  cursor: pointer;
  transition: color 0.15s ease;
}
.styles-module__toggleContent___0yfyP::before {
  content: "";
  position: absolute;
  inset: 5px;
  border-radius: 50%;
  pointer-events: none;
  background: transparent;
  transition: background-color 0.15s ease, transform 0.1s ease;
}
.styles-module__toggleContent___0yfyP.styles-module__expandedToggle___F7SRN {
  color: rgba(255, 255, 255, 0.85);
}
.styles-module__toggleContent___0yfyP.styles-module__expandedToggle___F7SRN:hover {
  color: #fff;
}
.styles-module__toggleContent___0yfyP.styles-module__expandedToggle___F7SRN:hover::before {
  background: rgba(255, 255, 255, 0.12);
}
.styles-module__toggleContent___0yfyP.styles-module__expandedToggle___F7SRN:active::before, .styles-module__toggleContent___0yfyP.styles-module__expandedToggle___F7SRN:active .styles-module__toggleGlyph___R7Oom {
  transform: scale(0.92);
}

.styles-module__toggleIcon___Jbtus {
  transform: translateY(-0.5px);
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.styles-module__expandedToggle___F7SRN .styles-module__toggleIcon___Jbtus {
  transform: none;
}

.styles-module__toggleGlyph___R7Oom {
  overflow: visible;
  transition: transform 0.1s ease;
}
.styles-module__toggleGlyph___R7Oom path {
  transform-box: fill-box;
  transform-origin: center;
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.16s ease;
}

.styles-module__toggleTopLine___hQaCm,
.styles-module__toggleMiddleLine___sFFVe {
  vector-effect: non-scaling-stroke;
}

.styles-module__toggleBottomLine___V-jX3 {
  transform-origin: left center;
}

.styles-module__toggleGlyph___R7Oom[data-active=true] .styles-module__toggleTopLine___hQaCm {
  transform: translateY(5.25px) rotate(45deg) scaleX(1.1422494);
}
.styles-module__toggleGlyph___R7Oom[data-active=true] .styles-module__toggleMiddleLine___sFFVe {
  transform: translateX(3.5px) rotate(-45deg) scaleX(2.4748737);
}
.styles-module__toggleGlyph___R7Oom[data-active=true] .styles-module__toggleBottomLine___V-jX3 {
  transform: scaleX(0);
  opacity: 0;
}
.styles-module__toggleGlyph___R7Oom[data-active=true] .styles-module__toggleSparkle___eeF99 {
  transform: scale(0);
  opacity: 0;
}

.styles-module__toggleContent___0yfyP:focus-visible,
.styles-module__controlButton___8Q0jc:focus-visible {
  outline: 2px solid var(--agentation-color-accent);
  outline-offset: 3px;
}

.styles-module__controlsContent___9GJWU {
  display: flex;
  align-items: center;
  gap: 6px;
  transition: filter 0.14s ease-out, opacity 0.14s ease-out, transform 0.36s cubic-bezier(0.19, 1, 0.22, 1);
}
.styles-module__controlsContent___9GJWU.styles-module__visible___KHwEW {
  transition: filter 0.3s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease-out, transform 0.42s cubic-bezier(0.19, 1, 0.22, 1);
  opacity: 1;
  filter: blur(0px);
  transform: scale(1);
  visibility: visible;
  pointer-events: auto;
}
.styles-module__controlsContent___9GJWU.styles-module__hidden___Ae8H4 {
  pointer-events: none;
  opacity: 0;
  filter: blur(6px);
  transform: scale(0.4);
}

@media (prefers-reduced-motion: reduce) {
  .styles-module__controlsContent___9GJWU,
  .styles-module__controlsContent___9GJWU.styles-module__visible___KHwEW,
  .styles-module__toggleContent___0yfyP,
  .styles-module__toggleContent___0yfyP::before,
  .styles-module__toggleGlyph___R7Oom,
  .styles-module__toggleIcon___Jbtus,
  .styles-module__toggleGlyph___R7Oom path {
    transition: none;
  }
  .styles-module__controlsContent___9GJWU.styles-module__hidden___Ae8H4 {
    filter: none;
    transform: none;
  }
}
.styles-module__badge___2XsgF {
  position: absolute;
  top: -13px;
  right: -13px;
  -webkit-user-select: none;
  user-select: none;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background-color: var(--agentation-color-accent);
  color: white;
  font-size: 0.625rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15), inset 0 0 0 1px rgba(255, 255, 255, 0.04);
  opacity: 1;
  transition: transform 0.3s ease, opacity 0.2s ease;
  transform: scale(1);
}
.styles-module__badge___2XsgF.styles-module__fadeOut___6Ut6- {
  opacity: 0;
  transform: scale(0);
  pointer-events: none;
}
.styles-module__badge___2XsgF.styles-module__entrance___sgHd8 {
  animation: styles-module__badgeEnter___mVQLj 0.3s cubic-bezier(0.34, 1.2, 0.64, 1) 0.4s both;
}

.styles-module__controlButton___8Q0jc {
  position: relative;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.85);
  transition: background-color 0.15s ease, color 0.15s ease, transform 0.1s ease, opacity 0.2s ease;
}
.styles-module__controlButton___8Q0jc:hover:not(:disabled):not([data-active=true]):not([data-failed=true]):not([data-auto-sync=true]):not([data-error=true]):not([data-no-hover=true]) {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}
.styles-module__controlButton___8Q0jc:active:not(:disabled) {
  transform: scale(0.92);
}
.styles-module__controlButton___8Q0jc:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.styles-module__controlButton___8Q0jc[data-active=true] {
  color: var(--agentation-color-blue);
  background-color: color-mix(in srgb, var(--agentation-color-blue) 25%, transparent);
}
.styles-module__controlButton___8Q0jc[data-error=true] {
  color: var(--agentation-color-red);
  background-color: color-mix(in srgb, var(--agentation-color-red) 25%, transparent);
}
.styles-module__controlButton___8Q0jc[data-danger]:hover:not(:disabled):not([data-active=true]):not([data-failed=true]) {
  background-color: color-mix(in srgb, var(--agentation-color-red) 25%, transparent);
  color: var(--agentation-color-red);
}
.styles-module__controlButton___8Q0jc[data-no-hover=true], .styles-module__controlButton___8Q0jc.styles-module__statusShowing___te6iu {
  cursor: default;
  pointer-events: none;
  background: transparent !important;
}
.styles-module__controlButton___8Q0jc[data-auto-sync=true] {
  color: var(--agentation-color-green);
  background: transparent;
  cursor: default;
}
.styles-module__controlButton___8Q0jc[data-failed=true] {
  color: var(--agentation-color-red);
  background-color: color-mix(in srgb, var(--agentation-color-red) 25%, transparent);
}

.styles-module__buttonBadge___NeFWb {
  position: absolute;
  top: 0px;
  right: 0px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background-color: var(--agentation-color-accent);
  color: white;
  font-size: 0.625rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 0 2px #1a1a1a, 0 1px 3px rgba(0, 0, 0, 0.2);
  pointer-events: none;
}
[data-agentation-theme=light] .styles-module__buttonBadge___NeFWb {
  box-shadow: 0 0 0 2px #fff, 0 1px 3px rgba(0, 0, 0, 0.2);
}

@keyframes styles-module__mcpIndicatorPulseConnected___EDodZ {
  0%, 100% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--agentation-color-green) 50%, transparent);
  }
  50% {
    box-shadow: 0 0 0 5px color-mix(in srgb, var(--agentation-color-green) 0%, transparent);
  }
}
@keyframes styles-module__mcpIndicatorPulseConnecting___cCYte {
  0%, 100% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--agentation-color-yellow) 50%, transparent);
  }
  50% {
    box-shadow: 0 0 0 5px color-mix(in srgb, var(--agentation-color-yellow) 0%, transparent);
  }
}
.styles-module__mcpIndicator___zGJeL {
  position: absolute;
  top: 3px;
  right: 3px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  pointer-events: none;
  transition: background-color 0.3s ease, opacity 0.15s ease, transform 0.15s ease;
  opacity: 1;
  transform: scale(1);
}
.styles-module__mcpIndicator___zGJeL.styles-module__connected___7c28g {
  background-color: var(--agentation-color-green);
  animation: styles-module__mcpIndicatorPulseConnected___EDodZ 2.5s ease-in-out infinite;
}
.styles-module__mcpIndicator___zGJeL.styles-module__connecting___uo-CW {
  background-color: var(--agentation-color-yellow);
  animation: styles-module__mcpIndicatorPulseConnecting___cCYte 1.5s ease-in-out infinite;
}
.styles-module__mcpIndicator___zGJeL.styles-module__hidden___Ae8H4 {
  opacity: 0;
  transform: scale(0);
  animation: none;
}

@keyframes styles-module__connectionPulse___-Zycw {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.6;
    transform: scale(0.9);
  }
}
.styles-module__connectionIndicatorWrapper___L-e-3 {
  width: 8px;
  height: 34px;
  margin-left: 6px;
  margin-right: 6px;
}

.styles-module__connectionIndicator___afk9p {
  position: relative;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  opacity: 0;
  transition: opacity 0.3s ease, background-color 0.3s ease;
  cursor: default;
}

.styles-module__connectionIndicatorVisible___C-i5B {
  opacity: 1;
}

.styles-module__connectionIndicatorConnected___IY8pR {
  background-color: var(--agentation-color-green);
  animation: styles-module__connectionPulse___-Zycw 2.5s ease-in-out infinite;
}

.styles-module__connectionIndicatorDisconnected___kmpaZ {
  background-color: var(--agentation-color-red);
  animation: none;
}

.styles-module__connectionIndicatorConnecting___QmSLH {
  background-color: var(--agentation-color-yellow);
  animation: styles-module__connectionPulse___-Zycw 1s ease-in-out infinite;
}

.styles-module__buttonWrapper___rBcdv {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}
.styles-module__buttonWrapper___rBcdv:hover .styles-module__buttonTooltip___Burd9 {
  opacity: 1;
  visibility: visible;
  transform: translateX(-50%) scale(1);
  transition-delay: 0.85s;
}
.styles-module__buttonWrapper___rBcdv:has(.styles-module__controlButton___8Q0jc:disabled):hover .styles-module__buttonTooltip___Burd9 {
  opacity: 0;
  visibility: hidden;
}

.styles-module__tooltipsInSession___-0lHH .styles-module__buttonWrapper___rBcdv:hover .styles-module__buttonTooltip___Burd9 {
  transition-delay: 0s;
}

.styles-module__sendButtonWrapper___UUxG6 {
  width: 0;
  opacity: 0;
  overflow: hidden;
  pointer-events: none;
  margin-left: -6px;
  transition: width 0.36s cubic-bezier(0.19, 1, 0.22, 1), opacity 0.2s cubic-bezier(0.19, 1, 0.22, 1), margin 0.36s cubic-bezier(0.19, 1, 0.22, 1);
}
.styles-module__sendButtonWrapper___UUxG6 .styles-module__controlButton___8Q0jc {
  transform: scale(0.8);
  transition: transform 0.36s cubic-bezier(0.19, 1, 0.22, 1);
}
.styles-module__sendButtonWrapper___UUxG6.styles-module__sendButtonVisible___WPSQU {
  width: 34px;
  opacity: 1;
  overflow: visible;
  pointer-events: auto;
  margin-left: 0;
}
.styles-module__sendButtonWrapper___UUxG6.styles-module__sendButtonVisible___WPSQU .styles-module__controlButton___8Q0jc {
  transform: scale(1);
}

.styles-module__buttonTooltip___Burd9 {
  position: absolute;
  bottom: calc(100% + 14px);
  left: 50%;
  transform: translateX(-50%) scale(0.95);
  padding: 6px 10px;
  background: #1a1a1a;
  color: rgba(255, 255, 255, 0.9);
  font-size: 12px;
  font-weight: 500;
  border-radius: 8px;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  z-index: 100001;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  transition: opacity 0.135s ease, transform 0.135s ease, visibility 0.135s ease;
}
.styles-module__buttonTooltip___Burd9::after {
  content: "";
  position: absolute;
  top: calc(100% - 4px);
  left: 50%;
  transform: translateX(-50%) rotate(45deg);
  width: 8px;
  height: 8px;
  background: #1a1a1a;
  border-radius: 0 0 2px 0;
}

.styles-module__shortcut___lEAQk {
  margin-left: 4px;
  opacity: 0.5;
}

.styles-module__tooltipBelow___m6ats .styles-module__buttonTooltip___Burd9 {
  bottom: auto;
  top: calc(100% + 14px);
  transform: translateX(-50%) scale(0.95);
}
.styles-module__tooltipBelow___m6ats .styles-module__buttonTooltip___Burd9::after {
  top: -4px;
  bottom: auto;
  border-radius: 2px 0 0 0;
}

.styles-module__tooltipBelow___m6ats .styles-module__buttonWrapper___rBcdv:hover .styles-module__buttonTooltip___Burd9 {
  transform: translateX(-50%) scale(1);
}

.styles-module__tooltipsHidden___VtLJG .styles-module__buttonTooltip___Burd9 {
  opacity: 0 !important;
  visibility: hidden !important;
  transition: none !important;
}

.styles-module__tooltipVisible___0jcCv,
.styles-module__tooltipsHidden___VtLJG .styles-module__tooltipVisible___0jcCv {
  opacity: 1 !important;
  visibility: visible !important;
  transform: translateX(-50%) scale(1) !important;
  transition-delay: 0s !important;
}

.styles-module__buttonWrapperAlignLeft___myzIp .styles-module__buttonTooltip___Burd9 {
  left: 50%;
  transform: translateX(-12px) scale(0.95);
}
.styles-module__buttonWrapperAlignLeft___myzIp .styles-module__buttonTooltip___Burd9::after {
  left: 16px;
}
.styles-module__buttonWrapperAlignLeft___myzIp:hover .styles-module__buttonTooltip___Burd9 {
  transform: translateX(-12px) scale(1);
}

.styles-module__tooltipBelow___m6ats .styles-module__buttonWrapperAlignLeft___myzIp .styles-module__buttonTooltip___Burd9 {
  transform: translateX(-12px) scale(0.95);
}
.styles-module__tooltipBelow___m6ats .styles-module__buttonWrapperAlignLeft___myzIp:hover .styles-module__buttonTooltip___Burd9 {
  transform: translateX(-12px) scale(1);
}

.styles-module__buttonWrapperAlignRight___HCQFR .styles-module__buttonTooltip___Burd9 {
  left: 50%;
  transform: translateX(calc(-100% + 12px)) scale(0.95);
}
.styles-module__buttonWrapperAlignRight___HCQFR .styles-module__buttonTooltip___Burd9::after {
  left: auto;
  right: 8px;
}
.styles-module__buttonWrapperAlignRight___HCQFR:hover .styles-module__buttonTooltip___Burd9 {
  transform: translateX(calc(-100% + 12px)) scale(1);
}

.styles-module__tooltipBelow___m6ats .styles-module__buttonWrapperAlignRight___HCQFR .styles-module__buttonTooltip___Burd9 {
  transform: translateX(calc(-100% + 12px)) scale(0.95);
}
.styles-module__tooltipBelow___m6ats .styles-module__buttonWrapperAlignRight___HCQFR:hover .styles-module__buttonTooltip___Burd9 {
  transform: translateX(calc(-100% + 12px)) scale(1);
}

.styles-module__divider___c--s1 {
  width: 1px;
  height: 12px;
  background: rgba(255, 255, 255, 0.15);
  margin: 0 3px;
}

.styles-module__overlay___Q1O9y {
  position: fixed;
  inset: 0;
  z-index: 99997;
  pointer-events: none;
}
.styles-module__overlay___Q1O9y > * {
  pointer-events: auto;
}

.styles-module__hoverHighlight___ogakW {
  position: fixed;
  border: 2px solid color-mix(in srgb, var(--agentation-color-accent) 50%, transparent);
  border-radius: 4px;
  background-color: color-mix(in srgb, var(--agentation-color-accent) 4%, transparent);
  pointer-events: none !important;
  box-sizing: border-box;
  will-change: opacity;
  contain: layout style;
}
.styles-module__hoverHighlight___ogakW.styles-module__enter___WFIki {
  animation: styles-module__hoverHighlightIn___6WYHY 0.12s ease-out forwards;
}

.styles-module__multiSelectOutline___cSJ-m {
  position: fixed;
  border: 2px dashed color-mix(in srgb, var(--agentation-color-green) 60%, transparent);
  border-radius: 4px;
  pointer-events: none !important;
  background-color: color-mix(in srgb, var(--agentation-color-green) 5%, transparent);
  box-sizing: border-box;
  will-change: opacity;
}
.styles-module__multiSelectOutline___cSJ-m.styles-module__enter___WFIki {
  animation: styles-module__fadeIn___b9qmf 0.15s ease-out forwards;
}
.styles-module__multiSelectOutline___cSJ-m.styles-module__exit___fyOJ0 {
  animation: styles-module__fadeOut___6Ut6- 0.15s ease-out forwards;
}

.styles-module__singleSelectOutline___QhX-O {
  position: fixed;
  border: 2px solid color-mix(in srgb, var(--agentation-color-blue) 60%, transparent);
  border-radius: 4px;
  pointer-events: none !important;
  background-color: color-mix(in srgb, var(--agentation-color-blue) 5%, transparent);
  box-sizing: border-box;
  will-change: opacity;
}
.styles-module__singleSelectOutline___QhX-O.styles-module__enter___WFIki {
  animation: styles-module__fadeIn___b9qmf 0.15s ease-out forwards;
}
.styles-module__singleSelectOutline___QhX-O.styles-module__exit___fyOJ0 {
  animation: styles-module__fadeOut___6Ut6- 0.15s ease-out forwards;
}

.styles-module__hoverTooltip___bvLk7 {
  position: fixed;
  z-index: 99999;
  font-size: 0.6875rem;
  font-weight: 500;
  color: #fff;
  background: rgba(0, 0, 0, 0.85);
  padding: 0.35rem 0.6rem;
  border-radius: 0.375rem;
  pointer-events: none !important;
  white-space: nowrap;
  max-width: min(280px, 100vw - 16px - 1.2rem);
  overflow: hidden;
  text-overflow: ellipsis;
}
.styles-module__hoverTooltip___bvLk7.styles-module__enter___WFIki {
  animation: styles-module__hoverTooltipIn___FYGQx 0.1s ease-out forwards;
}

.styles-module__hoverReactPath___gx1IJ {
  font-size: 0.625rem;
  color: rgba(255, 255, 255, 0.6);
  margin-bottom: 0.15rem;
  overflow: hidden;
  text-overflow: ellipsis;
}

.styles-module__hoverElementName___QMLMl {
  overflow: hidden;
  text-overflow: ellipsis;
}

.styles-module__markersLayer___-25j1 {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 0;
  z-index: 99998;
  pointer-events: none;
}
.styles-module__markersLayer___-25j1 > * {
  pointer-events: auto;
}

.styles-module__fixedMarkersLayer___ffyX6 {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 99998;
  pointer-events: none;
}
.styles-module__fixedMarkersLayer___ffyX6 > * {
  pointer-events: auto;
}

.styles-module__marker___6sQrs {
  position: absolute;
  width: 22px;
  height: 22px;
  background: var(--agentation-color-blue);
  color: white;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.6875rem;
  font-weight: 600;
  transform: translate(-50%, -50%) scale(1);
  opacity: 1;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2), inset 0 0 0 1px rgba(0, 0, 0, 0.04);
  -webkit-user-select: none;
  user-select: none;
  will-change: transform, opacity;
  contain: layout style;
  z-index: 1;
}
.styles-module__marker___6sQrs:hover {
  z-index: 2;
}
.styles-module__marker___6sQrs:not(.styles-module__enter___WFIki):not(.styles-module__exit___fyOJ0):not(.styles-module__clearing___FQ--7) {
  transition: background-color 0.15s ease, transform 0.1s ease;
}
.styles-module__marker___6sQrs.styles-module__enter___WFIki {
  animation: styles-module__markerIn___5FaAP 0.25s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.styles-module__marker___6sQrs.styles-module__exit___fyOJ0 {
  animation: styles-module__markerOut___GU5jX 0.2s ease-out both;
  pointer-events: none;
}
.styles-module__marker___6sQrs.styles-module__clearing___FQ--7 {
  animation: styles-module__markerOut___GU5jX 0.15s ease-out both;
  pointer-events: none;
}
.styles-module__marker___6sQrs:not(.styles-module__enter___WFIki):not(.styles-module__exit___fyOJ0):not(.styles-module__clearing___FQ--7):hover {
  transform: translate(-50%, -50%) scale(1.1);
}
.styles-module__marker___6sQrs.styles-module__pending___2IHLC {
  position: fixed;
  background-color: var(--agentation-color-blue);
  cursor: default;
}
.styles-module__marker___6sQrs.styles-module__fixed___dBMHC {
  position: fixed;
}
.styles-module__marker___6sQrs.styles-module__multiSelect___YWiuz {
  background-color: var(--agentation-color-green);
  width: 26px;
  height: 26px;
  border-radius: 6px;
  font-size: 0.75rem;
}
.styles-module__marker___6sQrs.styles-module__multiSelect___YWiuz.styles-module__pending___2IHLC {
  background-color: var(--agentation-color-green);
}
.styles-module__marker___6sQrs.styles-module__hovered___ZgXIy {
  background-color: var(--agentation-color-red);
}

.styles-module__renumber___nCTxD {
  display: block;
  animation: styles-module__renumberRoll___Wgbq3 0.2s ease-out;
}

@keyframes styles-module__renumberRoll___Wgbq3 {
  0% {
    transform: translateX(-40%);
    opacity: 0;
  }
  100% {
    transform: translateX(0);
    opacity: 1;
  }
}
.styles-module__markerTooltip___aLJID {
  position: absolute;
  top: calc(100% + 10px);
  left: 50%;
  transform: translateX(-50%) scale(0.909);
  z-index: 100002;
  background: #1a1a1a;
  padding: 8px 0.75rem;
  border-radius: 0.75rem;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-weight: 400;
  color: #fff;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.08);
  min-width: 120px;
  max-width: 200px;
  pointer-events: none;
  cursor: default;
}
.styles-module__markerTooltip___aLJID.styles-module__enter___WFIki {
  animation: styles-module__tooltipIn___0N31w 0.1s ease-out forwards;
}

.styles-module__markerQuote___FHmrz {
  display: block;
  font-size: 12px;
  font-style: italic;
  color: rgba(255, 255, 255, 0.6);
  margin-bottom: 0.3125rem;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.styles-module__markerNote___QkrrS {
  display: block;
  font-size: 13px;
  font-weight: 400;
  line-height: 1.4;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding-bottom: 2px;
}

.styles-module__markerHint___2iF-6 {
  display: block;
  font-size: 0.625rem;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.6);
  margin-top: 0.375rem;
  white-space: nowrap;
}

.styles-module__settingsPanel___OxX3Y {
  position: absolute;
  right: 5px;
  bottom: calc(100% + 0.5rem);
  z-index: 1;
  overflow: hidden;
  background: #1c1c1c;
  border-radius: 1rem;
  padding: 13px 0 16px;
  min-width: 205px;
  cursor: default;
  opacity: 1;
  box-shadow: 0 1px 8px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(0, 0, 0, 0.04);
  transition: background-color 0.25s ease, box-shadow 0.25s ease;
}
.styles-module__settingsPanel___OxX3Y::before, .styles-module__settingsPanel___OxX3Y::after {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  width: 16px;
  z-index: 2;
  pointer-events: none;
}
.styles-module__settingsPanel___OxX3Y::before {
  left: 0;
  background: linear-gradient(to right, #1c1c1c 0%, transparent 100%);
}
.styles-module__settingsPanel___OxX3Y::after {
  right: 0;
  background: linear-gradient(to left, #1c1c1c 0%, transparent 100%);
}
.styles-module__settingsPanel___OxX3Y .styles-module__settingsHeader___pwDY9,
.styles-module__settingsPanel___OxX3Y .styles-module__settingsBrand___0gJeM,
.styles-module__settingsPanel___OxX3Y .styles-module__settingsBrandSlash___uTG18,
.styles-module__settingsPanel___OxX3Y .styles-module__settingsVersion___TUcFq,
.styles-module__settingsPanel___OxX3Y .styles-module__settingsSection___m-YM2,
.styles-module__settingsPanel___OxX3Y .styles-module__settingsLabel___8UjfX,
.styles-module__settingsPanel___OxX3Y .styles-module__cycleButton___FMKfw,
.styles-module__settingsPanel___OxX3Y .styles-module__cycleDot___nPgLY,
.styles-module__settingsPanel___OxX3Y .styles-module__dropdownButton___16NPz,
.styles-module__settingsPanel___OxX3Y .styles-module__toggleLabel___Xm8Aa,
.styles-module__settingsPanel___OxX3Y .styles-module__customCheckbox___U39ax,
.styles-module__settingsPanel___OxX3Y .styles-module__sliderLabel___U8sPr,
.styles-module__settingsPanel___OxX3Y .styles-module__slider___GLdxp,
.styles-module__settingsPanel___OxX3Y .styles-module__themeToggle___2rUjA {
  transition: background-color 0.25s ease, color 0.25s ease, border-color 0.25s ease;
}
.styles-module__settingsPanel___OxX3Y.styles-module__enter___WFIki {
  opacity: 1;
  transform: translateY(0) scale(1);
  filter: blur(0px);
  transition: opacity 0.2s ease, transform 0.2s ease, filter 0.2s ease;
}
.styles-module__settingsPanel___OxX3Y.styles-module__exit___fyOJ0 {
  opacity: 0;
  transform: translateY(8px) scale(0.95);
  filter: blur(5px);
  pointer-events: none;
  transition: opacity 0.1s ease, transform 0.1s ease, filter 0.1s ease;
}
[data-agentation-theme=dark] .styles-module__settingsPanel___OxX3Y {
  background: #1a1a1a;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.08);
}
[data-agentation-theme=dark] .styles-module__settingsPanel___OxX3Y .styles-module__settingsLabel___8UjfX {
  color: rgba(255, 255, 255, 0.6);
}
[data-agentation-theme=dark] .styles-module__settingsPanel___OxX3Y .styles-module__settingsOption___UNa12 {
  color: rgba(255, 255, 255, 0.85);
}
[data-agentation-theme=dark] .styles-module__settingsPanel___OxX3Y .styles-module__settingsOption___UNa12:hover {
  background: rgba(255, 255, 255, 0.1);
}
[data-agentation-theme=dark] .styles-module__settingsPanel___OxX3Y .styles-module__settingsOption___UNa12.styles-module__selected___OwRqP {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
}
[data-agentation-theme=dark] .styles-module__settingsPanel___OxX3Y .styles-module__toggleLabel___Xm8Aa {
  color: rgba(255, 255, 255, 0.85);
}

.styles-module__settingsPanelContainer___Xksv8 {
  overflow: visible;
  position: relative;
  display: flex;
  padding: 0 1rem;
}

.styles-module__settingsPage___6YfHH {
  min-width: 100%;
  flex-shrink: 0;
  transition: transform 0.2s ease, opacity 0.2s ease;
  transition-delay: 0s;
  opacity: 1;
}

.styles-module__settingsPage___6YfHH.styles-module__slideLeft___Ps01J {
  transform: translateX(-24px);
  opacity: 0;
  pointer-events: none;
}

.styles-module__automationsPage___uvCq6 {
  position: absolute;
  top: 0;
  left: 24px;
  width: 100%;
  height: 100%;
  padding: 3px 1rem 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  transition: transform 0.2s ease, opacity 0.2s ease;
  opacity: 0;
  pointer-events: none;
}

.styles-module__automationsPage___uvCq6.styles-module__slideIn___4-qXe {
  transform: translateX(-24px);
  opacity: 1;
  pointer-events: auto;
}

.styles-module__settingsNavLink___wCzJt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0;
  border: none;
  background: transparent;
  font-family: inherit;
  font-size: 0.8125rem;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.5);
  cursor: pointer;
  transition: color 0.15s ease;
}
.styles-module__settingsNavLink___wCzJt:hover {
  color: rgba(255, 255, 255, 0.9);
}
[data-agentation-theme=light] .styles-module__settingsNavLink___wCzJt {
  color: rgba(0, 0, 0, 0.5);
}
[data-agentation-theme=light] .styles-module__settingsNavLink___wCzJt:hover {
  color: rgba(0, 0, 0, 0.8);
}
.styles-module__settingsNavLink___wCzJt svg {
  color: rgba(255, 255, 255, 0.4);
  transition: color 0.15s ease;
}
.styles-module__settingsNavLink___wCzJt:hover svg {
  color: #fff;
}
[data-agentation-theme=light] .styles-module__settingsNavLink___wCzJt svg {
  color: rgba(0, 0, 0, 0.25);
}
[data-agentation-theme=light] .styles-module__settingsNavLink___wCzJt:hover svg {
  color: rgba(0, 0, 0, 0.8);
}

.styles-module__settingsNavLinkRight___ZWwhj {
  display: flex;
  align-items: center;
  gap: 6px;
}

.styles-module__mcpNavIndicator___cl9pO {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.styles-module__mcpNavIndicator___cl9pO.styles-module__connected___7c28g {
  background-color: var(--agentation-color-green);
  animation: styles-module__mcpPulse___uNggr 2.5s ease-in-out infinite;
}
.styles-module__mcpNavIndicator___cl9pO.styles-module__connecting___uo-CW {
  background-color: var(--agentation-color-yellow);
  animation: styles-module__mcpPulse___uNggr 1.5s ease-in-out infinite;
}

.styles-module__settingsBackButton___bIe2j {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 0 12px 0;
  margin: -6px 0 0.5rem 0;
  border: none;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 0;
  background: transparent;
  font-family: inherit;
  font-size: 0.8125rem;
  font-weight: 500;
  letter-spacing: -0.15px;
  color: #fff;
  cursor: pointer;
  transition: transform 0.12s cubic-bezier(0.32, 0.72, 0, 1);
}
.styles-module__settingsBackButton___bIe2j svg {
  opacity: 0.4;
  flex-shrink: 0;
  transition: opacity 0.15s ease, transform 0.18s cubic-bezier(0.32, 0.72, 0, 1);
}
.styles-module__settingsBackButton___bIe2j:hover {
  border-bottom-color: rgba(255, 255, 255, 0.07);
}
.styles-module__settingsBackButton___bIe2j:hover svg {
  opacity: 1;
}
[data-agentation-theme=light] .styles-module__settingsBackButton___bIe2j {
  color: rgba(0, 0, 0, 0.85);
  border-bottom-color: rgba(0, 0, 0, 0.08);
}
[data-agentation-theme=light] .styles-module__settingsBackButton___bIe2j:hover {
  border-bottom-color: rgba(0, 0, 0, 0.08);
}

.styles-module__automationHeader___InP0r {
  display: flex;
  align-items: center;
  gap: 0.125rem;
  font-size: 0.8125rem;
  font-weight: 400;
  color: #fff;
}
[data-agentation-theme=light] .styles-module__automationHeader___InP0r {
  color: rgba(0, 0, 0, 0.85);
}

.styles-module__automationDescription___NKlmo {
  font-size: 0.6875rem;
  font-weight: 300;
  color: rgba(255, 255, 255, 0.5);
  margin-top: 2px;
  line-height: 14px;
}
[data-agentation-theme=light] .styles-module__automationDescription___NKlmo {
  color: rgba(0, 0, 0, 0.5);
}

.styles-module__learnMoreLink___8xv-x {
  color: rgba(255, 255, 255, 0.8);
  text-decoration: underline dotted;
  text-decoration-color: rgba(255, 255, 255, 0.2);
  text-underline-offset: 2px;
  transition: color 0.15s ease;
}
.styles-module__learnMoreLink___8xv-x:hover {
  color: #fff;
}
[data-agentation-theme=light] .styles-module__learnMoreLink___8xv-x {
  color: rgba(0, 0, 0, 0.6);
  text-decoration-color: rgba(0, 0, 0, 0.2);
}
[data-agentation-theme=light] .styles-module__learnMoreLink___8xv-x:hover {
  color: rgba(0, 0, 0, 0.85);
}

.styles-module__autoSendRow___UblX5 {
  display: flex;
  align-items: center;
  gap: 8px;
}

.styles-module__autoSendLabel___icDc2 {
  font-size: 0.6875rem;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.4);
  transition: color 0.15s ease;
}
.styles-module__autoSendLabel___icDc2.styles-module__active___-zoN6 {
  color: #66b8ff;
  color: color(display-p3 0.4 0.72 1);
}
[data-agentation-theme=light] .styles-module__autoSendLabel___icDc2 {
  color: rgba(0, 0, 0, 0.4);
}
[data-agentation-theme=light] .styles-module__autoSendLabel___icDc2.styles-module__active___-zoN6 {
  color: var(--agentation-color-blue);
}

.styles-module__webhookUrlInput___2375C {
  display: block;
  width: 100%;
  flex: 1;
  min-height: 60px;
  box-sizing: border-box;
  margin-top: 11px;
  padding: 8px 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.03);
  font-family: inherit;
  font-size: 0.75rem;
  font-weight: 400;
  color: #fff;
  outline: none;
  resize: none;
  user-select: text;
  transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}
.styles-module__webhookUrlInput___2375C::placeholder {
  color: rgba(255, 255, 255, 0.3);
}
.styles-module__webhookUrlInput___2375C:focus {
  border-color: rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.08);
}
[data-agentation-theme=light] .styles-module__webhookUrlInput___2375C {
  border-color: rgba(0, 0, 0, 0.1);
  background: rgba(0, 0, 0, 0.03);
  color: rgba(0, 0, 0, 0.85);
}
[data-agentation-theme=light] .styles-module__webhookUrlInput___2375C::placeholder {
  color: rgba(0, 0, 0, 0.3);
}
[data-agentation-theme=light] .styles-module__webhookUrlInput___2375C:focus {
  border-color: rgba(0, 0, 0, 0.25);
  background: rgba(0, 0, 0, 0.05);
}

.styles-module__settingsHeader___pwDY9 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 24px;
  margin-bottom: 0.5rem;
  padding-bottom: 9px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.styles-module__settingsBrand___0gJeM {
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: -0.0094em;
  color: #fff;
  text-decoration: none;
}

.styles-module__settingsBrandSlash___uTG18 {
  color: var(--agentation-color-accent);
  transition: color 0.2s ease;
}

.styles-module__settingsVersion___TUcFq {
  font-size: 11px;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.4);
  margin-left: auto;
  letter-spacing: -0.0094em;
}

.styles-module__settingsSection___m-YM2 + .styles-module__settingsSection___m-YM2 {
  margin-top: 0.5rem;
  padding-top: 0.5rem;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}
.styles-module__settingsSection___m-YM2.styles-module__settingsSectionExtraPadding___jdhFV {
  padding-top: calc(0.5rem + 4px);
}

.styles-module__settingsSectionGrow___h-5HZ {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.styles-module__settingsRow___3sdhc {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 24px;
}
.styles-module__settingsRow___3sdhc.styles-module__settingsRowMarginTop___zA0Sp {
  margin-top: 8px;
}

.styles-module__dropdownContainer___BVnxe {
  position: relative;
}

.styles-module__dropdownButton___16NPz {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.5rem;
  border: none;
  border-radius: 0.375rem;
  background: transparent;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #fff;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
  letter-spacing: -0.0094em;
}
.styles-module__dropdownButton___16NPz:hover {
  background: rgba(255, 255, 255, 0.08);
}
.styles-module__dropdownButton___16NPz svg {
  opacity: 0.6;
}

.styles-module__cycleButton___FMKfw {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0;
  border: none;
  background: transparent;
  font-size: 0.8125rem;
  font-weight: 500;
  color: #fff;
  cursor: pointer;
  letter-spacing: -0.0094em;
}
[data-agentation-theme=light] .styles-module__cycleButton___FMKfw {
  color: rgba(0, 0, 0, 0.85);
}
.styles-module__cycleButton___FMKfw:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.styles-module__settingsRowDisabled___EgS0V .styles-module__settingsLabel___8UjfX {
  color: rgba(255, 255, 255, 0.2);
}
[data-agentation-theme=light] .styles-module__settingsRowDisabled___EgS0V .styles-module__settingsLabel___8UjfX {
  color: rgba(0, 0, 0, 0.2);
}
.styles-module__settingsRowDisabled___EgS0V .styles-module__toggleSwitch___l4Ygm {
  opacity: 0.4;
  cursor: not-allowed;
}

@keyframes styles-module__cycleTextIn___Q6zJf {
  0% {
    opacity: 0;
    transform: translateY(-6px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}
.styles-module__cycleButtonText___fD1LR {
  display: inline-block;
  animation: styles-module__cycleTextIn___Q6zJf 0.2s ease-out;
}

.styles-module__cycleDots___LWuoQ {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.styles-module__cycleDot___nPgLY {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.3);
  transform: scale(0.667);
  transition: background-color 0.25s ease-out, transform 0.25s ease-out;
}
.styles-module__cycleDot___nPgLY.styles-module__active___-zoN6 {
  background: #fff;
  transform: scale(1);
}
[data-agentation-theme=light] .styles-module__cycleDot___nPgLY {
  background: rgba(0, 0, 0, 0.2);
}
[data-agentation-theme=light] .styles-module__cycleDot___nPgLY.styles-module__active___-zoN6 {
  background: rgba(0, 0, 0, 0.7);
}

.styles-module__dropdownMenu___k73ER {
  position: absolute;
  right: 0;
  top: calc(100% + 0.25rem);
  background: #1a1a1a;
  border-radius: 0.5rem;
  padding: 0.25rem;
  min-width: 120px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.1);
  z-index: 10;
  animation: styles-module__scaleIn___c-r1K 0.15s ease-out;
}

.styles-module__dropdownItem___ylsLj {
  width: 100%;
  display: flex;
  align-items: center;
  padding: 0.5rem 0.625rem;
  border: none;
  border-radius: 0.375rem;
  background: transparent;
  font-size: 0.8125rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.85);
  cursor: pointer;
  text-align: left;
  transition: background-color 0.15s ease, color 0.15s ease;
  letter-spacing: -0.0094em;
}
.styles-module__dropdownItem___ylsLj:hover {
  background: rgba(255, 255, 255, 0.08);
}
.styles-module__dropdownItem___ylsLj.styles-module__selected___OwRqP {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  font-weight: 600;
}

.styles-module__settingsLabel___8UjfX {
  font-size: 0.8125rem;
  font-weight: 400;
  letter-spacing: -0.0094em;
  color: rgba(255, 255, 255, 0.5);
  display: flex;
  align-items: center;
  gap: 0.125rem;
}
[data-agentation-theme=light] .styles-module__settingsLabel___8UjfX {
  color: rgba(0, 0, 0, 0.5);
}

.styles-module__settingsLabelMarker___ewdtV {
  padding-top: 3px;
  margin-bottom: 10px;
}

.styles-module__settingsOptions___LyrBA {
  display: flex;
  gap: 0.25rem;
}

.styles-module__settingsOption___UNa12 {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  padding: 0.375rem 0.5rem;
  border: none;
  border-radius: 0.375rem;
  background: transparent;
  font-size: 0.6875rem;
  font-weight: 500;
  color: rgba(0, 0, 0, 0.7);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.styles-module__settingsOption___UNa12:hover {
  background: rgba(0, 0, 0, 0.05);
}
.styles-module__settingsOption___UNa12.styles-module__selected___OwRqP {
  background: color-mix(in srgb, var(--agentation-color-blue) 15%, transparent);
  color: var(--agentation-color-blue);
}

.styles-module__sliderContainer___ducXj {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.styles-module__slider___GLdxp {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 4px;
  background: rgba(255, 255, 255, 0.15);
  border-radius: 2px;
  outline: none;
  cursor: pointer;
}
.styles-module__slider___GLdxp::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  background: white;
  border-radius: 50%;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}
.styles-module__slider___GLdxp::-moz-range-thumb {
  width: 14px;
  height: 14px;
  background: white;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}
.styles-module__slider___GLdxp:hover::-webkit-slider-thumb {
  transform: scale(1.15);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
}
.styles-module__slider___GLdxp:hover::-moz-range-thumb {
  transform: scale(1.15);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
}

.styles-module__sliderLabels___FhLDB {
  display: flex;
  justify-content: space-between;
}

.styles-module__sliderLabel___U8sPr {
  font-size: 0.625rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.4);
  cursor: pointer;
  transition: color 0.15s ease;
}
.styles-module__sliderLabel___U8sPr:hover {
  color: rgba(255, 255, 255, 0.7);
}
.styles-module__sliderLabel___U8sPr.styles-module__active___-zoN6 {
  color: rgba(255, 255, 255, 0.9);
}

.styles-module__colorOptions___iHCNX {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.375rem;
  margin-bottom: 1px;
}

.styles-module__colorOption___IodiY {
  display: block;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid transparent;
  background-color: var(--swatch);
  cursor: pointer;
  transition: transform 0.2s cubic-bezier(0.25, 1, 0.5, 1);
}
@supports (color: color(display-p3 0 0 0)) {
  .styles-module__colorOption___IodiY {
    background-color: var(--swatch-p3);
  }
}
.styles-module__colorOption___IodiY:hover {
  transform: scale(1.15);
}
.styles-module__colorOption___IodiY.styles-module__selected___OwRqP {
  transform: scale(0.83);
}

.styles-module__colorOptionRing___U2xpo {
  display: flex;
  width: 24px;
  height: 24px;
  border: 2px solid transparent;
  border-radius: 50%;
  transition: border-color 0.3s ease;
}
.styles-module__colorOptionRing___U2xpo.styles-module__selected___OwRqP {
  border-color: var(--swatch);
}
@supports (color: color(display-p3 0 0 0)) {
  .styles-module__colorOptionRing___U2xpo.styles-module__selected___OwRqP {
    border-color: var(--swatch-p3);
  }
}

.styles-module__settingsToggle___fBrFn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
}
.styles-module__settingsToggle___fBrFn + .styles-module__settingsToggle___fBrFn {
  margin-top: calc(0.5rem + 6px);
}
.styles-module__settingsToggle___fBrFn input[type=checkbox] {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}
.styles-module__settingsToggle___fBrFn.styles-module__settingsToggleMarginBottom___MZUyF {
  margin-bottom: calc(0.5rem + 6px);
}

@keyframes styles-module__mcpPulse___uNggr {
  0% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--agentation-color-green) 50%, transparent);
  }
  70% {
    box-shadow: 0 0 0 6px color-mix(in srgb, var(--agentation-color-green) 0%, transparent);
  }
  100% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--agentation-color-green) 0%, transparent);
  }
}
@keyframes styles-module__mcpPulseError___fov9B {
  0% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--agentation-color-red) 50%, transparent);
  }
  70% {
    box-shadow: 0 0 0 6px color-mix(in srgb, var(--agentation-color-red) 0%, transparent);
  }
  100% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--agentation-color-red) 0%, transparent);
  }
}
.styles-module__mcpStatusDot___ibgkc {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.styles-module__mcpStatusDot___ibgkc.styles-module__connecting___uo-CW {
  background-color: var(--agentation-color-yellow);
  animation: styles-module__mcpPulse___uNggr 1.5s infinite;
}
.styles-module__mcpStatusDot___ibgkc.styles-module__connected___7c28g {
  background-color: var(--agentation-color-green);
  animation: styles-module__mcpPulse___uNggr 2.5s ease-in-out infinite;
}
.styles-module__mcpStatusDot___ibgkc.styles-module__disconnected___cHPxR {
  background-color: var(--agentation-color-red);
  animation: styles-module__mcpPulseError___fov9B 2s infinite;
}

.styles-module__drawCanvas___7cG9U {
  position: fixed;
  inset: 0;
  z-index: 99996;
  pointer-events: none !important;
}
.styles-module__drawCanvas___7cG9U.styles-module__active___-zoN6 {
  pointer-events: auto !important;
  cursor: crosshair !important;
}
.styles-module__drawCanvas___7cG9U.styles-module__active___-zoN6[data-stroke-hover] {
  cursor: pointer !important;
}

.styles-module__dragSelection___kZLq2 {
  position: fixed;
  top: 0;
  left: 0;
  border: 2px solid color-mix(in srgb, var(--agentation-color-green) 60%, transparent);
  border-radius: 4px;
  background-color: color-mix(in srgb, var(--agentation-color-green) 8%, transparent);
  pointer-events: none;
  z-index: 99997;
  will-change: transform, width, height;
  contain: layout style;
}

.styles-module__dragCount___KM90j {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background-color: var(--agentation-color-green);
  color: white;
  font-size: 0.875rem;
  font-weight: 600;
  padding: 0.25rem 0.5rem;
  border-radius: 1rem;
  min-width: 1.5rem;
  text-align: center;
}

.styles-module__highlightsContainer___-0xzG {
  position: fixed;
  top: 0;
  left: 0;
  pointer-events: none;
  z-index: 99996;
}

.styles-module__selectedElementHighlight___fyVlI {
  position: fixed;
  top: 0;
  left: 0;
  border: 2px solid color-mix(in srgb, var(--agentation-color-green) 50%, transparent);
  border-radius: 4px;
  background: color-mix(in srgb, var(--agentation-color-green) 6%, transparent);
  pointer-events: none;
  will-change: transform, width, height;
  contain: layout style;
}

[data-agentation-theme=light] .styles-module__toolbarContainer___dIhma {
  background: #fff;
  color: rgba(0, 0, 0, 0.85);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08), 0 4px 16px rgba(0, 0, 0, 0.06), 0 0 0 1px rgba(0, 0, 0, 0.04);
}
[data-agentation-theme=light] .styles-module__toolbarContainer___dIhma.styles-module__collapsed___Rydsn:hover {
  background: #f5f5f5;
}
[data-agentation-theme=light] .styles-module__toggleContent___0yfyP {
  color: rgba(0, 0, 0, 0.85);
}
[data-agentation-theme=light] .styles-module__toggleContent___0yfyP.styles-module__expandedToggle___F7SRN {
  color: rgba(0, 0, 0, 0.5);
}
[data-agentation-theme=light] .styles-module__toggleContent___0yfyP.styles-module__expandedToggle___F7SRN:hover {
  color: rgba(0, 0, 0, 0.85);
}
[data-agentation-theme=light] .styles-module__toggleContent___0yfyP.styles-module__expandedToggle___F7SRN:hover::before {
  background: rgba(0, 0, 0, 0.06);
}
[data-agentation-theme=light] .styles-module__controlButton___8Q0jc {
  color: rgba(0, 0, 0, 0.5);
}
[data-agentation-theme=light] .styles-module__controlButton___8Q0jc:hover:not(:disabled):not([data-active=true]):not([data-failed=true]):not([data-auto-sync=true]):not([data-error=true]):not([data-no-hover=true]) {
  background: rgba(0, 0, 0, 0.06);
  color: rgba(0, 0, 0, 0.85);
}
[data-agentation-theme=light] .styles-module__controlButton___8Q0jc[data-active=true] {
  color: var(--agentation-color-blue);
  background: color-mix(in srgb, var(--agentation-color-blue) 15%, transparent);
}
[data-agentation-theme=light] .styles-module__controlButton___8Q0jc[data-error=true] {
  color: var(--agentation-color-red);
  background: color-mix(in srgb, var(--agentation-color-red) 15%, transparent);
}
[data-agentation-theme=light] .styles-module__controlButton___8Q0jc[data-danger]:hover:not(:disabled):not([data-active=true]):not([data-failed=true]) {
  color: var(--agentation-color-red);
  background: color-mix(in srgb, var(--agentation-color-red) 15%, transparent);
}
[data-agentation-theme=light] .styles-module__controlButton___8Q0jc[data-auto-sync=true] {
  color: var(--agentation-color-green);
  background: transparent;
}
[data-agentation-theme=light] .styles-module__controlButton___8Q0jc[data-failed=true] {
  color: var(--agentation-color-red);
  background: color-mix(in srgb, var(--agentation-color-red) 15%, transparent);
}
[data-agentation-theme=light] .styles-module__buttonTooltip___Burd9 {
  background: #fff;
  color: rgba(0, 0, 0, 0.85);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08), 0 4px 16px rgba(0, 0, 0, 0.06), 0 0 0 1px rgba(0, 0, 0, 0.04);
}
[data-agentation-theme=light] .styles-module__buttonTooltip___Burd9::after {
  background: #fff;
}
[data-agentation-theme=light] .styles-module__divider___c--s1 {
  background: rgba(0, 0, 0, 0.1);
}`,L={toolbar:"styles-module__toolbar___wNsdK",markersLayer:"styles-module__markersLayer___-25j1",fixedMarkersLayer:"styles-module__fixedMarkersLayer___ffyX6",controlsContent:"styles-module__controlsContent___9GJWU",disableTransitions:"styles-module__disableTransitions___EopxO",positionContext:"styles-module__positionContext___AZFHE",toolbarContainer:"styles-module__toolbarContainer___dIhma",entrance:"styles-module__entrance___sgHd8",toolbarEnter:"styles-module__toolbarEnter___u8RRu",hiding:"styles-module__hiding___1td44",toolbarHide:"styles-module__toolbarHide___y8kaT",collapsed:"styles-module__collapsed___Rydsn",expanded:"styles-module__expanded___ofKPx",serverConnected:"styles-module__serverConnected___Gfbou",buttonWrapper:"styles-module__buttonWrapper___rBcdv",toggleWrapper:"styles-module__toggleWrapper___7N0-q",togglePlaceholder:"styles-module__togglePlaceholder___wnqrL",toggleContent:"styles-module__toggleContent___0yfyP",expandedToggle:"styles-module__expandedToggle___F7SRN",toggleGlyph:"styles-module__toggleGlyph___R7Oom",toggleIcon:"styles-module__toggleIcon___Jbtus",toggleTopLine:"styles-module__toggleTopLine___hQaCm",toggleMiddleLine:"styles-module__toggleMiddleLine___sFFVe",toggleBottomLine:"styles-module__toggleBottomLine___V-jX3",toggleSparkle:"styles-module__toggleSparkle___eeF99",controlButton:"styles-module__controlButton___8Q0jc",visible:"styles-module__visible___KHwEW",hidden:"styles-module__hidden___Ae8H4",badge:"styles-module__badge___2XsgF",fadeOut:"styles-module__fadeOut___6Ut6-",badgeEnter:"styles-module__badgeEnter___mVQLj",statusShowing:"styles-module__statusShowing___te6iu",buttonBadge:"styles-module__buttonBadge___NeFWb",mcpIndicator:"styles-module__mcpIndicator___zGJeL",connected:"styles-module__connected___7c28g",mcpIndicatorPulseConnected:"styles-module__mcpIndicatorPulseConnected___EDodZ",connecting:"styles-module__connecting___uo-CW",mcpIndicatorPulseConnecting:"styles-module__mcpIndicatorPulseConnecting___cCYte",connectionIndicatorWrapper:"styles-module__connectionIndicatorWrapper___L-e-3",connectionIndicator:"styles-module__connectionIndicator___afk9p",connectionIndicatorVisible:"styles-module__connectionIndicatorVisible___C-i5B",connectionIndicatorConnected:"styles-module__connectionIndicatorConnected___IY8pR",connectionPulse:"styles-module__connectionPulse___-Zycw",connectionIndicatorDisconnected:"styles-module__connectionIndicatorDisconnected___kmpaZ",connectionIndicatorConnecting:"styles-module__connectionIndicatorConnecting___QmSLH",buttonTooltip:"styles-module__buttonTooltip___Burd9",tooltipsInSession:"styles-module__tooltipsInSession___-0lHH",sendButtonWrapper:"styles-module__sendButtonWrapper___UUxG6",sendButtonVisible:"styles-module__sendButtonVisible___WPSQU",shortcut:"styles-module__shortcut___lEAQk",tooltipBelow:"styles-module__tooltipBelow___m6ats",tooltipsHidden:"styles-module__tooltipsHidden___VtLJG",tooltipVisible:"styles-module__tooltipVisible___0jcCv",buttonWrapperAlignLeft:"styles-module__buttonWrapperAlignLeft___myzIp",buttonWrapperAlignRight:"styles-module__buttonWrapperAlignRight___HCQFR",divider:"styles-module__divider___c--s1",overlay:"styles-module__overlay___Q1O9y",hoverHighlight:"styles-module__hoverHighlight___ogakW",enter:"styles-module__enter___WFIki",hoverHighlightIn:"styles-module__hoverHighlightIn___6WYHY",multiSelectOutline:"styles-module__multiSelectOutline___cSJ-m",fadeIn:"styles-module__fadeIn___b9qmf",exit:"styles-module__exit___fyOJ0",singleSelectOutline:"styles-module__singleSelectOutline___QhX-O",hoverTooltip:"styles-module__hoverTooltip___bvLk7",hoverTooltipIn:"styles-module__hoverTooltipIn___FYGQx",hoverReactPath:"styles-module__hoverReactPath___gx1IJ",hoverElementName:"styles-module__hoverElementName___QMLMl",marker:"styles-module__marker___6sQrs",clearing:"styles-module__clearing___FQ--7",markerIn:"styles-module__markerIn___5FaAP",markerOut:"styles-module__markerOut___GU5jX",pending:"styles-module__pending___2IHLC",fixed:"styles-module__fixed___dBMHC",multiSelect:"styles-module__multiSelect___YWiuz",hovered:"styles-module__hovered___ZgXIy",renumber:"styles-module__renumber___nCTxD",renumberRoll:"styles-module__renumberRoll___Wgbq3",markerTooltip:"styles-module__markerTooltip___aLJID",tooltipIn:"styles-module__tooltipIn___0N31w",markerQuote:"styles-module__markerQuote___FHmrz",markerNote:"styles-module__markerNote___QkrrS",markerHint:"styles-module__markerHint___2iF-6",settingsPanel:"styles-module__settingsPanel___OxX3Y",settingsHeader:"styles-module__settingsHeader___pwDY9",settingsBrand:"styles-module__settingsBrand___0gJeM",settingsBrandSlash:"styles-module__settingsBrandSlash___uTG18",settingsVersion:"styles-module__settingsVersion___TUcFq",settingsSection:"styles-module__settingsSection___m-YM2",settingsLabel:"styles-module__settingsLabel___8UjfX",cycleButton:"styles-module__cycleButton___FMKfw",cycleDot:"styles-module__cycleDot___nPgLY",dropdownButton:"styles-module__dropdownButton___16NPz",toggleLabel:"styles-module__toggleLabel___Xm8Aa",customCheckbox:"styles-module__customCheckbox___U39ax",sliderLabel:"styles-module__sliderLabel___U8sPr",slider:"styles-module__slider___GLdxp",themeToggle:"styles-module__themeToggle___2rUjA",settingsOption:"styles-module__settingsOption___UNa12",selected:"styles-module__selected___OwRqP",settingsPanelContainer:"styles-module__settingsPanelContainer___Xksv8",settingsPage:"styles-module__settingsPage___6YfHH",slideLeft:"styles-module__slideLeft___Ps01J",automationsPage:"styles-module__automationsPage___uvCq6",slideIn:"styles-module__slideIn___4-qXe",settingsNavLink:"styles-module__settingsNavLink___wCzJt",settingsNavLinkRight:"styles-module__settingsNavLinkRight___ZWwhj",mcpNavIndicator:"styles-module__mcpNavIndicator___cl9pO",mcpPulse:"styles-module__mcpPulse___uNggr",settingsBackButton:"styles-module__settingsBackButton___bIe2j",automationHeader:"styles-module__automationHeader___InP0r",automationDescription:"styles-module__automationDescription___NKlmo",learnMoreLink:"styles-module__learnMoreLink___8xv-x",autoSendRow:"styles-module__autoSendRow___UblX5",autoSendLabel:"styles-module__autoSendLabel___icDc2",active:"styles-module__active___-zoN6",webhookUrlInput:"styles-module__webhookUrlInput___2375C",settingsSectionExtraPadding:"styles-module__settingsSectionExtraPadding___jdhFV",settingsSectionGrow:"styles-module__settingsSectionGrow___h-5HZ",settingsRow:"styles-module__settingsRow___3sdhc",settingsRowMarginTop:"styles-module__settingsRowMarginTop___zA0Sp",dropdownContainer:"styles-module__dropdownContainer___BVnxe",settingsRowDisabled:"styles-module__settingsRowDisabled___EgS0V",toggleSwitch:"styles-module__toggleSwitch___l4Ygm",cycleButtonText:"styles-module__cycleButtonText___fD1LR",cycleTextIn:"styles-module__cycleTextIn___Q6zJf",cycleDots:"styles-module__cycleDots___LWuoQ",dropdownMenu:"styles-module__dropdownMenu___k73ER",scaleIn:"styles-module__scaleIn___c-r1K",dropdownItem:"styles-module__dropdownItem___ylsLj",settingsLabelMarker:"styles-module__settingsLabelMarker___ewdtV",settingsOptions:"styles-module__settingsOptions___LyrBA",sliderContainer:"styles-module__sliderContainer___ducXj",sliderLabels:"styles-module__sliderLabels___FhLDB",colorOptions:"styles-module__colorOptions___iHCNX",colorOption:"styles-module__colorOption___IodiY",colorOptionRing:"styles-module__colorOptionRing___U2xpo",settingsToggle:"styles-module__settingsToggle___fBrFn",settingsToggleMarginBottom:"styles-module__settingsToggleMarginBottom___MZUyF",mcpStatusDot:"styles-module__mcpStatusDot___ibgkc",disconnected:"styles-module__disconnected___cHPxR",mcpPulseError:"styles-module__mcpPulseError___fov9B",drawCanvas:"styles-module__drawCanvas___7cG9U",dragSelection:"styles-module__dragSelection___kZLq2",dragCount:"styles-module__dragCount___KM90j",highlightsContainer:"styles-module__highlightsContainer___-0xzG",selectedElementHighlight:"styles-module__selectedElementHighlight___fyVlI",scaleOut:"styles-module__scaleOut___Wctwz",slideUp:"styles-module__slideUp___kgD36",slideDown:"styles-module__slideDown___zcdje"};function ma({active:t}){return e.jsxs("svg",{className:L.toggleGlyph,"data-active":t,width:"24",height:"24",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true",children:[e.jsx("path",{className:L.toggleTopLine,d:"M5.5 6.75H18.5"}),e.jsx("path",{className:L.toggleMiddleLine,d:"M5.5 12H11.5"}),e.jsx("path",{className:L.toggleBottomLine,d:"M5.5 17.25H9.25"}),e.jsx("path",{className:L.toggleSparkle,d:"M16 12.75L16.5179 13.9677C16.8078 14.6494 17.3506 15.1922 18.0323 15.4821L19.25 16L18.0323 16.5179C17.3506 16.8078 16.8078 17.3506 16.5179 18.0323L16 19.25L15.4821 18.0323C15.1922 17.3506 14.6494 16.8078 13.9677 16.5179L12.75 16L13.9677 15.4821C14.6494 15.1922 15.1922 14.6494 15.4821 13.9677L16 12.75Z"})]})}var X={navigation:{width:800,height:56},hero:{width:800,height:320},header:{width:800,height:80},section:{width:800,height:400},sidebar:{width:240,height:400},footer:{width:800,height:160},modal:{width:480,height:300},card:{width:280,height:240},text:{width:400,height:120},image:{width:320,height:200},video:{width:480,height:270},table:{width:560,height:220},grid:{width:600,height:300},list:{width:300,height:180},chart:{width:400,height:240},button:{width:140,height:40},input:{width:280,height:56},form:{width:360,height:320},tabs:{width:480,height:240},dropdown:{width:200,height:200},toggle:{width:44,height:24},search:{width:320,height:44},avatar:{width:48,height:48},badge:{width:80,height:28},breadcrumb:{width:300,height:24},pagination:{width:300,height:36},progress:{width:240,height:8},divider:{width:600,height:1},accordion:{width:400,height:200},carousel:{width:600,height:300},toast:{width:320,height:64},tooltip:{width:180,height:40},pricing:{width:300,height:360},testimonial:{width:360,height:200},cta:{width:600,height:160},alert:{width:400,height:56},banner:{width:800,height:48},stat:{width:200,height:120},stepper:{width:480,height:48},tag:{width:72,height:28},rating:{width:160,height:28},map:{width:480,height:300},timeline:{width:360,height:320},fileUpload:{width:360,height:180},codeBlock:{width:480,height:200},calendar:{width:300,height:300},notification:{width:360,height:72},productCard:{width:280,height:360},profile:{width:280,height:200},drawer:{width:320,height:400},popover:{width:240,height:160},logo:{width:120,height:40},faq:{width:560,height:320},gallery:{width:560,height:360},checkbox:{width:20,height:20},radio:{width:20,height:20},slider:{width:240,height:32},datePicker:{width:300,height:320},skeleton:{width:320,height:120},chip:{width:96,height:32},icon:{width:24,height:24},spinner:{width:32,height:32},feature:{width:360,height:200},team:{width:560,height:280},login:{width:360,height:360},contact:{width:400,height:320}},Oi=[{section:"Layout",items:[{type:"navigation",label:"Navigation",...X.navigation},{type:"header",label:"Header",...X.header},{type:"hero",label:"Hero",...X.hero},{type:"section",label:"Section",...X.section},{type:"sidebar",label:"Sidebar",...X.sidebar},{type:"footer",label:"Footer",...X.footer},{type:"modal",label:"Modal",...X.modal},{type:"banner",label:"Banner",...X.banner},{type:"drawer",label:"Drawer",...X.drawer},{type:"popover",label:"Popover",...X.popover},{type:"divider",label:"Divider",...X.divider}]},{section:"Content",items:[{type:"card",label:"Card",...X.card},{type:"text",label:"Text",...X.text},{type:"image",label:"Image",...X.image},{type:"video",label:"Video",...X.video},{type:"table",label:"Table",...X.table},{type:"grid",label:"Grid",...X.grid},{type:"list",label:"List",...X.list},{type:"chart",label:"Chart",...X.chart},{type:"codeBlock",label:"Code Block",...X.codeBlock},{type:"map",label:"Map",...X.map},{type:"timeline",label:"Timeline",...X.timeline},{type:"calendar",label:"Calendar",...X.calendar},{type:"accordion",label:"Accordion",...X.accordion},{type:"carousel",label:"Carousel",...X.carousel},{type:"logo",label:"Logo",...X.logo},{type:"faq",label:"FAQ",...X.faq},{type:"gallery",label:"Gallery",...X.gallery}]},{section:"Controls",items:[{type:"button",label:"Button",...X.button},{type:"input",label:"Input",...X.input},{type:"search",label:"Search",...X.search},{type:"form",label:"Form",...X.form},{type:"tabs",label:"Tabs",...X.tabs},{type:"dropdown",label:"Dropdown",...X.dropdown},{type:"toggle",label:"Toggle",...X.toggle},{type:"stepper",label:"Stepper",...X.stepper},{type:"rating",label:"Rating",...X.rating},{type:"fileUpload",label:"File Upload",...X.fileUpload},{type:"checkbox",label:"Checkbox",...X.checkbox},{type:"radio",label:"Radio",...X.radio},{type:"slider",label:"Slider",...X.slider},{type:"datePicker",label:"Date Picker",...X.datePicker}]},{section:"Elements",items:[{type:"avatar",label:"Avatar",...X.avatar},{type:"badge",label:"Badge",...X.badge},{type:"tag",label:"Tag",...X.tag},{type:"breadcrumb",label:"Breadcrumb",...X.breadcrumb},{type:"pagination",label:"Pagination",...X.pagination},{type:"progress",label:"Progress",...X.progress},{type:"alert",label:"Alert",...X.alert},{type:"toast",label:"Toast",...X.toast},{type:"notification",label:"Notification",...X.notification},{type:"tooltip",label:"Tooltip",...X.tooltip},{type:"stat",label:"Stat",...X.stat},{type:"skeleton",label:"Skeleton",...X.skeleton},{type:"chip",label:"Chip",...X.chip},{type:"icon",label:"Icon",...X.icon},{type:"spinner",label:"Spinner",...X.spinner}]},{section:"Blocks",items:[{type:"pricing",label:"Pricing",...X.pricing},{type:"testimonial",label:"Testimonial",...X.testimonial},{type:"cta",label:"CTA",...X.cta},{type:"productCard",label:"Product Card",...X.productCard},{type:"profile",label:"Profile",...X.profile},{type:"feature",label:"Feature",...X.feature},{type:"team",label:"Team",...X.team},{type:"login",label:"Login",...X.login},{type:"contact",label:"Contact",...X.contact}]}],Ht={};for(const t of Oi)for(const n of t.items)Ht[n.type]=n;function T({w:t,h:n=3,strong:o}){return e.jsx("div",{style:{width:typeof t=="number"?`${t}px`:t,height:n,borderRadius:2,background:o?"var(--agd-bar-strong)":"var(--agd-bar)",flexShrink:0}})}function Je({w:t,h:n,radius:o=3,style:s}){return e.jsx("div",{style:{width:typeof t=="number"?`${t}px`:t,height:typeof n=="number"?`${n}px`:n,borderRadius:o,border:"1px dashed var(--agd-stroke)",background:"var(--agd-fill)",flexShrink:0,...s}})}function vt({size:t}){return e.jsx("div",{style:{width:t,height:t,borderRadius:"50%",border:"1px dashed var(--agd-stroke)",background:"var(--agd-fill)",flexShrink:0}})}function fa({width:t,height:n}){const o=Math.max(8,n*.2);return e.jsxs("div",{style:{display:"flex",alignItems:"center",height:"100%",padding:`0 ${o}px`,gap:t*.02},children:[e.jsx(Je,{w:Math.max(20,n*.5),h:Math.max(12,n*.4),radius:2}),e.jsxs("div",{style:{flex:1,display:"flex",gap:t*.03,marginLeft:t*.04},children:[e.jsx(T,{w:t*.06}),e.jsx(T,{w:t*.07}),e.jsx(T,{w:t*.05}),e.jsx(T,{w:t*.06})]}),e.jsx(Je,{w:t*.1,h:Math.min(28,n*.5),radius:4})]})}function pa({width:t,height:n,text:o}){return e.jsxs("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",height:"100%",gap:n*.05},children:[o?e.jsx("span",{style:{fontSize:Math.min(20,n*.08),fontWeight:600,color:"var(--agd-text-3)",textAlign:"center",maxWidth:"80%"},children:o}):e.jsx(T,{w:t*.5,h:Math.max(6,n*.04),strong:!0}),e.jsx(T,{w:t*.6}),e.jsx(T,{w:t*.4}),e.jsx(Je,{w:Math.min(140,t*.2),h:Math.min(36,n*.12),radius:6,style:{marginTop:n*.06}})]})}function ga({width:t,height:n}){const o=Math.max(3,Math.floor(n/36));return e.jsxs("div",{style:{padding:t*.08,display:"flex",flexDirection:"column",gap:n*.03},children:[e.jsx(T,{w:t*.6,h:4,strong:!0}),Array.from({length:o},(s,r)=>e.jsxs("div",{style:{display:"flex",alignItems:"center",gap:6},children:[e.jsx(Je,{w:10,h:10,radius:2}),e.jsx(T,{w:t*(.4+r*17%30/100)})]},r))]})}function ya({width:t,height:n}){const o=Math.max(2,Math.min(4,Math.floor(t/160)));return e.jsx("div",{style:{display:"flex",padding:`${n*.12}px ${t*.03}px`,gap:t*.05},children:Array.from({length:o},(s,r)=>e.jsxs("div",{style:{flex:1,display:"flex",flexDirection:"column",gap:4},children:[e.jsx(T,{w:"60%",h:3,strong:!0}),e.jsx(T,{w:"80%",h:2}),e.jsx(T,{w:"70%",h:2}),e.jsx(T,{w:"60%",h:2})]},r))})}function xa({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column"},children:[e.jsxs("div",{style:{padding:"10px 12px",borderBottom:"1px solid var(--agd-stroke)",display:"flex",alignItems:"center",justifyContent:"space-between"},children:[e.jsx(T,{w:t*.3,h:4,strong:!0}),e.jsx("div",{style:{width:14,height:14,border:"1px solid var(--agd-stroke)",borderRadius:3}})]}),e.jsxs("div",{style:{flex:1,padding:12,display:"flex",flexDirection:"column",gap:6},children:[e.jsx(T,{w:"90%"}),e.jsx(T,{w:"70%"}),e.jsx(T,{w:"80%"})]}),e.jsxs("div",{style:{padding:"10px 12px",borderTop:"1px solid var(--agd-stroke)",display:"flex",justifyContent:"flex-end",gap:8},children:[e.jsx(Je,{w:70,h:26,radius:4}),e.jsx(Je,{w:70,h:26,radius:4,style:{background:"var(--agd-bar)"}})]})]})}function ba({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column"},children:[e.jsx("div",{style:{height:"40%",background:"var(--agd-fill)",borderBottom:"1px dashed var(--agd-stroke)"}}),e.jsxs("div",{style:{flex:1,padding:10,display:"flex",flexDirection:"column",gap:5},children:[e.jsx(T,{w:"70%",h:4,strong:!0}),e.jsx(T,{w:"95%",h:2}),e.jsx(T,{w:"85%",h:2}),e.jsx(T,{w:"50%",h:2})]})]})}function wa({width:t,height:n,text:o}){if(o)return e.jsx("div",{style:{padding:4,fontSize:Math.min(14,n*.3),lineHeight:1.5,color:"var(--agd-text-3)",wordBreak:"break-word",overflow:"hidden"},children:o});const s=Math.max(2,Math.floor(n/18));return e.jsxs("div",{style:{display:"flex",flexDirection:"column",gap:6,padding:4},children:[e.jsx(T,{w:t*.6,h:5,strong:!0}),Array.from({length:s},(r,i)=>e.jsx(T,{w:`${70+i*13%25}%`,h:2},i))]})}function va({width:t,height:n}){return e.jsx("div",{style:{height:"100%",position:"relative"},children:e.jsxs("svg",{width:"100%",height:"100%",viewBox:`0 0 ${t} ${n}`,preserveAspectRatio:"none",fill:"none",children:[e.jsx("line",{x1:"0",y1:"0",x2:t,y2:n,stroke:"var(--agd-stroke)",strokeWidth:"1"}),e.jsx("line",{x1:t,y1:"0",x2:"0",y2:n,stroke:"var(--agd-stroke)",strokeWidth:"1"}),e.jsx("circle",{cx:t*.3,cy:n*.3,r:Math.min(t,n)*.08,fill:"var(--agd-fill)",stroke:"var(--agd-stroke)",strokeWidth:"0.8"})]})})}function ka({width:t,height:n}){const o=Math.max(2,Math.min(5,Math.floor(t/100))),s=Math.max(2,Math.min(6,Math.floor(n/32)));return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column"},children:[e.jsx("div",{style:{display:"flex",borderBottom:"1px solid var(--agd-stroke)",padding:"6px 0"},children:Array.from({length:o},(r,i)=>e.jsx("div",{style:{flex:1,padding:"0 8px"},children:e.jsx(T,{w:"70%",h:3,strong:!0})},i))}),Array.from({length:s},(r,i)=>e.jsx("div",{style:{display:"flex",borderBottom:"1px solid rgba(255,255,255,0.03)",padding:"6px 0"},children:Array.from({length:o},(a,h)=>e.jsx("div",{style:{flex:1,padding:"0 8px"},children:e.jsx(T,{w:`${50+(i*7+h*13)%40}%`,h:2})},h))},i))]})}function ja({width:t,height:n}){const o=Math.max(2,Math.floor(n/28));return e.jsx("div",{style:{display:"flex",flexDirection:"column",gap:4,padding:4},children:Array.from({length:o},(s,r)=>e.jsxs("div",{style:{display:"flex",alignItems:"center",gap:8,padding:"4px 0"},children:[e.jsx(vt,{size:8}),e.jsx(T,{w:`${55+r*17%35}%`,h:2})]},r))})}function Sa({width:t,height:n,text:o}){return e.jsx("div",{style:{height:"100%",borderRadius:Math.min(8,n/3),border:"1px solid var(--agd-stroke)",background:"var(--agd-fill)",display:"flex",alignItems:"center",justifyContent:"center"},children:o?e.jsx("span",{style:{fontSize:Math.min(13,n*.4),fontWeight:500,color:"var(--agd-text-3)",letterSpacing:"-0.01em"},children:o}):e.jsx(T,{w:Math.max(20,t*.5),h:3,strong:!0})})}function Ca({width:t,height:n}){return e.jsxs("div",{style:{display:"flex",flexDirection:"column",gap:4,height:"100%",justifyContent:"center"},children:[e.jsx(T,{w:Math.min(80,t*.3),h:2}),e.jsx("div",{style:{height:Math.min(36,n*.6),borderRadius:4,border:"1px dashed var(--agd-stroke)",background:"var(--agd-fill)",display:"flex",alignItems:"center",paddingLeft:8},children:e.jsx(T,{w:"40%",h:2})})]})}function Ma({width:t,height:n}){const o=Math.max(2,Math.min(5,Math.floor(n/56)));return e.jsxs("div",{style:{display:"flex",flexDirection:"column",gap:n*.04,padding:8},children:[Array.from({length:o},(s,r)=>e.jsxs("div",{style:{display:"flex",flexDirection:"column",gap:4},children:[e.jsx(T,{w:60+r*17%30,h:2}),e.jsx(Je,{w:"100%",h:28,radius:4})]},r)),e.jsx(Je,{w:Math.min(120,t*.35),h:30,radius:6,style:{marginTop:8,alignSelf:"flex-end",background:"var(--agd-bar)"}})]})}function $a({width:t,height:n}){const o=Math.max(2,Math.min(4,Math.floor(t/120)));return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column"},children:[e.jsx("div",{style:{display:"flex",gap:2,borderBottom:"1px solid var(--agd-stroke)"},children:Array.from({length:o},(s,r)=>e.jsx("div",{style:{padding:"8px 12px",borderBottom:r===0?"2px solid var(--agd-bar-strong)":"none"},children:e.jsx(T,{w:60,h:3,strong:r===0})},r))}),e.jsxs("div",{style:{flex:1,padding:12,display:"flex",flexDirection:"column",gap:6},children:[e.jsx(T,{w:"80%",h:2}),e.jsx(T,{w:"65%",h:2}),e.jsx(T,{w:"75%",h:2})]})]})}function Ra({width:t,height:n}){const o=Math.min(t,n)/2;return e.jsxs("svg",{width:"100%",height:"100%",viewBox:`0 0 ${t} ${n}`,fill:"none",children:[e.jsx("circle",{cx:t/2,cy:n/2,r:o-1,stroke:"var(--agd-stroke)",fill:"var(--agd-fill)",strokeWidth:"1.5",strokeDasharray:"3 2"}),e.jsx("circle",{cx:t/2,cy:n*.38,r:o*.28,stroke:"var(--agd-stroke)",fill:"var(--agd-fill)",strokeWidth:"0.8"}),e.jsx("path",{d:`M${t/2-o*.55} ${n*.78} C${t/2-o*.55} ${n*.55} ${t/2+o*.55} ${n*.55} ${t/2+o*.55} ${n*.78}`,stroke:"var(--agd-stroke)",fill:"var(--agd-fill)",strokeWidth:"0.8"})]})}function Ea({width:t,height:n}){return e.jsx("div",{style:{height:"100%",borderRadius:n/2,border:"1px solid var(--agd-stroke)",background:"var(--agd-fill)",display:"flex",alignItems:"center",justifyContent:"center"},children:e.jsx(T,{w:Math.max(16,t*.5),h:2,strong:!0})})}function Ia({width:t,height:n}){return e.jsxs("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",height:"100%",gap:n*.08},children:[e.jsx(T,{w:t*.5,h:Math.max(5,n*.06),strong:!0}),e.jsx(T,{w:t*.35})]})}function Na({width:t,height:n}){return e.jsxs("div",{style:{display:"flex",flexDirection:"column",height:"100%",gap:n*.04,padding:t*.04},children:[e.jsx(T,{w:t*.3,h:4,strong:!0}),e.jsx(T,{w:t*.7}),e.jsx(T,{w:t*.5}),e.jsxs("div",{style:{flex:1,display:"flex",gap:t*.03,marginTop:n*.06},children:[e.jsx(Je,{w:"33%",h:"100%",radius:4}),e.jsx(Je,{w:"33%",h:"100%",radius:4}),e.jsx(Je,{w:"33%",h:"100%",radius:4})]})]})}function La({width:t,height:n}){const o=Math.max(2,Math.min(4,Math.floor(t/140))),s=Math.max(1,Math.min(3,Math.floor(n/120)));return e.jsx("div",{style:{display:"grid",gridTemplateColumns:`repeat(${o}, 1fr)`,gridTemplateRows:`repeat(${s}, 1fr)`,gap:6,height:"100%"},children:Array.from({length:o*s},(r,i)=>e.jsx(Je,{w:"100%",h:"100%",radius:4},i))})}function Ta({width:t,height:n}){const o=Math.max(2,Math.floor((n-32)/28));return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column"},children:[e.jsx("div",{style:{padding:"6px 8px",borderBottom:"1px solid var(--agd-stroke)"},children:e.jsx(T,{w:t*.5,h:3,strong:!0})}),e.jsx("div",{style:{flex:1,padding:4,display:"flex",flexDirection:"column",gap:2},children:Array.from({length:o},(s,r)=>e.jsx("div",{style:{padding:"4px 6px",borderRadius:3,background:r===0?"var(--agd-fill)":"transparent"},children:e.jsx(T,{w:`${50+r*17%35}%`,h:2,strong:r===0})},r))})]})}function Da({width:t,height:n}){const o=Math.min(t,n)/2;return e.jsxs("svg",{width:"100%",height:"100%",viewBox:`0 0 ${t} ${n}`,fill:"none",children:[e.jsx("rect",{x:"1",y:"1",width:t-2,height:n-2,rx:o,stroke:"var(--agd-stroke)",strokeWidth:"1"}),e.jsx("circle",{cx:t-o,cy:n/2,r:o*.7,fill:"var(--agd-bar)"})]})}function Ba({width:t,height:n}){const o=Math.min(n/2,20);return e.jsxs("div",{style:{height:"100%",borderRadius:o,border:"1px dashed var(--agd-stroke)",background:"var(--agd-fill)",display:"flex",alignItems:"center",padding:`0 ${o*.6}px`,gap:6},children:[e.jsx(vt,{size:Math.min(14,n*.4)}),e.jsx(T,{w:"50%",h:2})]})}function Pa({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",borderRadius:8,border:"1px dashed var(--agd-stroke)",background:"var(--agd-fill)",display:"flex",alignItems:"center",padding:"0 10px",gap:8},children:[e.jsx(vt,{size:Math.min(20,n*.5)}),e.jsxs("div",{style:{flex:1,display:"flex",flexDirection:"column",gap:3},children:[e.jsx(T,{w:"60%",h:3,strong:!0}),e.jsx(T,{w:"80%",h:2})]}),e.jsx("div",{style:{width:14,height:14,border:"1px solid var(--agd-stroke)",borderRadius:3,flexShrink:0}})]})}function Aa({width:t,height:n}){return e.jsxs("svg",{width:"100%",height:"100%",viewBox:`0 0 ${t} ${n}`,fill:"none",children:[e.jsx("rect",{x:"0",y:"0",width:t,height:n,rx:n/2,stroke:"var(--agd-stroke)",strokeWidth:"0.8"}),e.jsx("rect",{x:"1",y:"1",width:t*.65,height:n-2,rx:(n-2)/2,fill:"var(--agd-bar)"})]})}function Oa({width:t,height:n}){const o=Math.max(3,Math.min(7,Math.floor(t/50))),s=t/(o*2);return e.jsx("div",{style:{height:"100%",display:"flex",alignItems:"flex-end",justifyContent:"space-around",padding:"0 4px",borderBottom:"1px solid var(--agd-stroke)"},children:Array.from({length:o},(r,i)=>{const a=30+(i*37+17)%55;return e.jsx(Je,{w:s,h:`${a}%`,radius:2},i)})})}function Fa({width:t,height:n}){const o=Math.min(t,n)*.12;return e.jsxs("div",{style:{height:"100%",position:"relative",display:"flex",alignItems:"center",justifyContent:"center"},children:[e.jsx(Je,{w:"100%",h:"100%",radius:4}),e.jsx("div",{style:{position:"absolute",width:o*2,height:o*2,borderRadius:"50%",border:"1.5px solid var(--agd-stroke)",background:"var(--agd-fill)",display:"flex",alignItems:"center",justifyContent:"center"},children:e.jsx("div",{style:{width:0,height:0,borderLeft:`${o*.6}px solid var(--agd-bar-strong)`,borderTop:`${o*.4}px solid transparent`,borderBottom:`${o*.4}px solid transparent`,marginLeft:o*.15}})})]})}function Wa({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column",alignItems:"center"},children:[e.jsx("div",{style:{flex:1,width:"100%",borderRadius:6,border:"1px dashed var(--agd-stroke)",background:"var(--agd-fill)",display:"flex",alignItems:"center",justifyContent:"center"},children:e.jsx(T,{w:"60%",h:2})}),e.jsx("div",{style:{width:8,height:8,background:"var(--agd-fill)",border:"1px dashed var(--agd-stroke)",borderTop:"none",borderLeft:"none",transform:"rotate(45deg)",marginTop:-5}})]})}function za({width:t,height:n}){const o=Math.max(2,Math.min(4,Math.floor(t/80)));return e.jsx("div",{style:{display:"flex",alignItems:"center",height:"100%",gap:4},children:Array.from({length:o},(s,r)=>e.jsxs("div",{style:{display:"flex",alignItems:"center",gap:4},children:[r>0&&e.jsx("span",{style:{color:"var(--agd-stroke)",fontSize:10},children:"/"}),e.jsx(T,{w:40+r*13%20,h:2,strong:r===o-1})]},r))})}function Ha({width:t,height:n}){const o=Math.max(3,Math.min(5,Math.floor(t/40))),s=Math.min(28,n*.8);return e.jsx("div",{style:{display:"flex",alignItems:"center",justifyContent:"center",height:"100%",gap:4},children:Array.from({length:o},(r,i)=>e.jsx(Je,{w:s,h:s,radius:4,style:i===1?{background:"var(--agd-bar)"}:void 0},i))})}function Ya({width:t}){return e.jsx("div",{style:{display:"flex",alignItems:"center",height:"100%"},children:e.jsx("div",{style:{width:"100%",height:1,background:"var(--agd-stroke)"}})})}function Xa({width:t,height:n}){const o=Math.max(2,Math.min(4,Math.floor(n/40)));return e.jsx("div",{style:{display:"flex",flexDirection:"column",height:"100%"},children:Array.from({length:o},(s,r)=>e.jsxs("div",{style:{borderBottom:"1px solid var(--agd-stroke)",padding:"8px 6px",display:"flex",alignItems:"center",justifyContent:"space-between",flex:r===0?2:1},children:[e.jsx(T,{w:`${40+r*17%25}%`,h:3,strong:!0}),e.jsx("span",{style:{fontSize:8,color:"var(--agd-stroke)"},children:r===0?"▼":"▶"})]},r))})}function Ua({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column",gap:6},children:[e.jsxs("div",{style:{flex:1,display:"flex",gap:6,alignItems:"center"},children:[e.jsx("span",{style:{fontSize:12,color:"var(--agd-stroke)"},children:"‹"}),e.jsx(Je,{w:"100%",h:"100%",radius:4}),e.jsx("span",{style:{fontSize:12,color:"var(--agd-stroke)"},children:"›"})]}),e.jsxs("div",{style:{display:"flex",justifyContent:"center",gap:4},children:[e.jsx(vt,{size:5}),e.jsx(vt,{size:5}),e.jsx(vt,{size:5})]})]})}function Qa({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column",alignItems:"center",padding:10,gap:n*.04},children:[e.jsx(T,{w:t*.4,h:3,strong:!0}),e.jsx(T,{w:t*.3,h:6,strong:!0}),e.jsx("div",{style:{flex:1,display:"flex",flexDirection:"column",gap:4,width:"100%",padding:"8px 0"},children:Array.from({length:4},(o,s)=>e.jsxs("div",{style:{display:"flex",alignItems:"center",gap:4},children:[e.jsx(vt,{size:5}),e.jsx(T,{w:`${50+s*17%35}%`,h:2})]},s))}),e.jsx(Je,{w:t*.7,h:Math.min(32,n*.1),radius:6,style:{background:"var(--agd-bar)"}})]})}function qa({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column",padding:10,gap:8},children:[e.jsx("span",{style:{fontSize:18,lineHeight:1,color:"var(--agd-stroke)",fontFamily:"serif"},children:"“"}),e.jsxs("div",{style:{flex:1,display:"flex",flexDirection:"column",gap:4},children:[e.jsx(T,{w:"90%",h:2}),e.jsx(T,{w:"75%",h:2}),e.jsx(T,{w:"60%",h:2})]}),e.jsxs("div",{style:{display:"flex",alignItems:"center",gap:6},children:[e.jsx(vt,{size:20}),e.jsxs("div",{style:{display:"flex",flexDirection:"column",gap:2},children:[e.jsx(T,{w:60,h:3,strong:!0}),e.jsx(T,{w:40,h:2})]})]})]})}function Ga({width:t,height:n}){return e.jsxs("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",height:"100%",gap:n*.08},children:[e.jsx(T,{w:t*.5,h:Math.max(4,n*.05),strong:!0}),e.jsx(T,{w:t*.35}),e.jsx(Je,{w:Math.min(140,t*.25),h:Math.min(32,n*.15),radius:6,style:{marginTop:n*.04,background:"var(--agd-bar)"}})]})}function Va({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",borderRadius:6,border:"1px dashed var(--agd-stroke)",background:"var(--agd-fill)",display:"flex",alignItems:"center",padding:"0 10px",gap:8},children:[e.jsx("div",{style:{width:16,height:16,borderRadius:"50%",border:"1.5px solid var(--agd-bar-strong)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0},children:e.jsx("div",{style:{width:2,height:6,background:"var(--agd-bar-strong)",borderRadius:1}})}),e.jsxs("div",{style:{flex:1,display:"flex",flexDirection:"column",gap:3},children:[e.jsx(T,{w:"40%",h:3,strong:!0}),e.jsx(T,{w:"70%",h:2})]})]})}function Ka({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",background:"var(--agd-fill)",display:"flex",alignItems:"center",justifyContent:"center",gap:8,padding:"0 12px"},children:[e.jsx(T,{w:t*.4,h:3,strong:!0}),e.jsx(Je,{w:60,h:Math.min(24,n*.6),radius:4})]})}function Ja({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:n*.06},children:[e.jsx(T,{w:t*.5,h:2}),e.jsx(T,{w:t*.4,h:Math.max(8,n*.18),strong:!0}),e.jsx(T,{w:t*.3,h:2})]})}function Za({width:t,height:n}){const o=Math.max(3,Math.min(5,Math.floor(t/100))),s=Math.min(12,n*.35);return e.jsx("div",{style:{display:"flex",alignItems:"center",justifyContent:"space-between",height:"100%",padding:"0 8px"},children:Array.from({length:o},(r,i)=>e.jsxs("div",{style:{display:"flex",alignItems:"center",gap:0,flex:1},children:[e.jsx("div",{style:{width:s,height:s,borderRadius:"50%",border:"1.5px solid var(--agd-stroke)",background:i===0?"var(--agd-bar)":"transparent",flexShrink:0}}),i<o-1&&e.jsx("div",{style:{flex:1,height:1,background:"var(--agd-stroke)",margin:"0 4px"}})]},i))})}function ec({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",borderRadius:4,border:"1px solid var(--agd-stroke)",background:"var(--agd-fill)",display:"flex",alignItems:"center",justifyContent:"center",gap:4,padding:"0 6px"},children:[e.jsx(T,{w:Math.max(16,t*.5),h:2,strong:!0}),e.jsx("div",{style:{width:8,height:8,borderRadius:"50%",border:"1px solid var(--agd-stroke)",flexShrink:0}})]})}function tc({width:t,height:n}){const s=Math.min(n*.7,t/7.5);return e.jsx("div",{style:{display:"flex",alignItems:"center",justifyContent:"center",height:"100%",gap:s*.2},children:Array.from({length:5},(r,i)=>e.jsx("svg",{width:s,height:s,viewBox:"0 0 16 16",fill:"none",children:e.jsx("path",{d:"M8 1.5l2 4 4.5.7-3.25 3.1.75 4.5L8 11.4l-4 2.4.75-4.5L1.5 6.2 6 5.5z",stroke:"var(--agd-stroke)",strokeWidth:"0.8",fill:i<3?"var(--agd-bar)":"none"})},i))})}function nc({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",position:"relative",borderRadius:4,border:"1px dashed var(--agd-stroke)",background:"var(--agd-fill)",overflow:"hidden"},children:[e.jsxs("svg",{width:"100%",height:"100%",viewBox:`0 0 ${t} ${n}`,fill:"none",style:{position:"absolute",inset:0},children:[e.jsx("line",{x1:0,y1:n*.3,x2:t,y2:n*.7,stroke:"var(--agd-stroke)",strokeWidth:"0.5",opacity:".2"}),e.jsx("line",{x1:0,y1:n*.6,x2:t,y2:n*.2,stroke:"var(--agd-stroke)",strokeWidth:"0.5",opacity:".15"}),e.jsx("line",{x1:t*.4,y1:0,x2:t*.6,y2:n,stroke:"var(--agd-stroke)",strokeWidth:"0.5",opacity:".15"})]}),e.jsx("div",{style:{position:"absolute",left:"50%",top:"40%",transform:"translate(-50%, -100%)"},children:e.jsxs("svg",{width:"16",height:"22",viewBox:"0 0 16 22",fill:"none",children:[e.jsx("path",{d:"M8 0C3.6 0 0 3.6 0 8c0 6 8 14 8 14s8-8 8-14c0-4.4-3.6-8-8-8z",fill:"var(--agd-bar)",opacity:".4"}),e.jsx("circle",{cx:"8",cy:"8",r:"3",fill:"var(--agd-fill)"})]})})]})}function oc({width:t,height:n}){const o=Math.max(3,Math.min(5,Math.floor(n/60)));return e.jsxs("div",{style:{display:"flex",height:"100%",padding:"8px 0"},children:[e.jsx("div",{style:{width:16,display:"flex",flexDirection:"column",alignItems:"center"},children:Array.from({length:o},(s,r)=>e.jsxs("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",flex:1},children:[e.jsx(vt,{size:8}),r<o-1&&e.jsx("div",{style:{flex:1,width:1,background:"var(--agd-stroke)"}})]},r))}),e.jsx("div",{style:{flex:1,display:"flex",flexDirection:"column",justifyContent:"space-around",paddingLeft:8},children:Array.from({length:o},(s,r)=>e.jsxs("div",{style:{display:"flex",flexDirection:"column",gap:3},children:[e.jsx(T,{w:`${35+r*13%25}%`,h:3,strong:!0}),e.jsx(T,{w:`${50+r*17%30}%`,h:2})]},r))})]})}function sc({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",borderRadius:8,border:"2px dashed var(--agd-stroke)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:n*.06},children:[e.jsxs("svg",{width:"24",height:"24",viewBox:"0 0 24 24",fill:"none",children:[e.jsx("path",{d:"M12 16V4m0 0l-4 4m4-4l4 4",stroke:"var(--agd-stroke)",strokeWidth:"1.5"}),e.jsx("path",{d:"M4 17v2a1 1 0 001 1h14a1 1 0 001-1v-2",stroke:"var(--agd-stroke)",strokeWidth:"1.5"})]}),e.jsx(T,{w:t*.4,h:2}),e.jsx(T,{w:t*.25,h:2})]})}function rc({width:t,height:n}){const o=Math.max(3,Math.min(8,Math.floor(n/20)));return e.jsxs("div",{style:{height:"100%",borderRadius:6,background:"var(--agd-fill)",border:"1px solid var(--agd-stroke)",padding:8,display:"flex",flexDirection:"column",gap:4},children:[e.jsxs("div",{style:{display:"flex",gap:3,marginBottom:4},children:[e.jsx(vt,{size:6}),e.jsx(vt,{size:6}),e.jsx(vt,{size:6})]}),Array.from({length:o},(s,r)=>e.jsx("div",{style:{display:"flex",gap:6,paddingLeft:r>0&&r<o-1?12:0},children:e.jsx(T,{w:`${25+r*23%50}%`,h:2,strong:r===0})},r))]})}function ic({width:t,height:n}){const r=Math.min((t-16)/7,(n-40)/6);return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column"},children:[e.jsxs("div",{style:{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"6px 8px"},children:[e.jsx("span",{style:{fontSize:8,color:"var(--agd-stroke)"},children:"‹"}),e.jsx(T,{w:t*.3,h:3,strong:!0}),e.jsx("span",{style:{fontSize:8,color:"var(--agd-stroke)"},children:"›"})]}),e.jsxs("div",{style:{display:"grid",gridTemplateColumns:"repeat(7, 1fr)",gap:2,padding:"0 4px",flex:1},children:[Array.from({length:7},(i,a)=>e.jsx("div",{style:{display:"flex",alignItems:"center",justifyContent:"center",height:r*.6},children:e.jsx(T,{w:r*.5,h:2})},`h${a}`)),Array.from({length:35},(i,a)=>e.jsx("div",{style:{display:"flex",alignItems:"center",justifyContent:"center",height:r},children:e.jsx("div",{style:{width:r*.6,height:r*.6,borderRadius:"50%",background:a===12?"var(--agd-bar)":"transparent",display:"flex",alignItems:"center",justifyContent:"center"},children:e.jsx("div",{style:{width:2,height:2,borderRadius:1,background:"var(--agd-bar-strong)",opacity:a===12?1:.3}})})},a))]})]})}function lc({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",borderRadius:8,border:"1px dashed var(--agd-stroke)",background:"var(--agd-fill)",display:"flex",alignItems:"center",padding:"0 10px",gap:8},children:[e.jsx(vt,{size:Math.min(32,n*.55)}),e.jsxs("div",{style:{flex:1,display:"flex",flexDirection:"column",gap:3},children:[e.jsx(T,{w:"50%",h:3,strong:!0}),e.jsx(T,{w:"75%",h:2})]}),e.jsx(T,{w:30,h:2})]})}function ac({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column"},children:[e.jsx("div",{style:{height:"50%",background:"var(--agd-fill)",borderBottom:"1px dashed var(--agd-stroke)"}}),e.jsxs("div",{style:{flex:1,padding:10,display:"flex",flexDirection:"column",gap:5},children:[e.jsx(T,{w:"65%",h:4,strong:!0}),e.jsx(T,{w:"40%",h:3}),e.jsx("div",{style:{flex:1}}),e.jsxs("div",{style:{display:"flex",alignItems:"center",justifyContent:"space-between"},children:[e.jsx(T,{w:"30%",h:5,strong:!0}),e.jsx(Je,{w:Math.min(70,t*.3),h:26,radius:4,style:{background:"var(--agd-bar)"}})]})]})]})}function cc({width:t,height:n}){const o=Math.min(48,n*.3);return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:n*.06},children:[e.jsx(vt,{size:o}),e.jsx(T,{w:t*.45,h:4,strong:!0}),e.jsx(T,{w:t*.3,h:2}),e.jsxs("div",{style:{display:"flex",gap:t*.08,marginTop:n*.04},children:[e.jsxs("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",gap:2},children:[e.jsx(T,{w:20,h:3,strong:!0}),e.jsx(T,{w:28,h:2})]}),e.jsxs("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",gap:2},children:[e.jsx(T,{w:20,h:3,strong:!0}),e.jsx(T,{w:28,h:2})]}),e.jsxs("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",gap:2},children:[e.jsx(T,{w:20,h:3,strong:!0}),e.jsx(T,{w:28,h:2})]})]})]})}function dc({width:t,height:n}){const o=Math.max(t*.6,80),s=Math.max(3,Math.floor(n/40));return e.jsxs("div",{style:{height:"100%",display:"flex"},children:[e.jsx("div",{style:{width:t-o,background:"var(--agd-fill)",opacity:.3}}),e.jsxs("div",{style:{flex:1,borderLeft:"1px solid var(--agd-stroke)",display:"flex",flexDirection:"column",padding:t*.04},children:[e.jsxs("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:n*.06},children:[e.jsx(T,{w:o*.4,h:4,strong:!0}),e.jsx("div",{style:{width:12,height:12,border:"1px solid var(--agd-stroke)",borderRadius:3}})]}),Array.from({length:s},(r,i)=>e.jsx("div",{style:{padding:"6px 0"},children:e.jsx(T,{w:`${50+i*17%35}%`,h:2,strong:i===0})},i))]})]})}function _c({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column",alignItems:"center"},children:[e.jsxs("div",{style:{flex:1,width:"100%",borderRadius:8,border:"1px dashed var(--agd-stroke)",background:"var(--agd-fill)",padding:10,display:"flex",flexDirection:"column",gap:5},children:[e.jsx(T,{w:"70%",h:3,strong:!0}),e.jsx(T,{w:"90%",h:2}),e.jsx(T,{w:"60%",h:2})]}),e.jsx("div",{style:{width:10,height:10,background:"var(--agd-fill)",border:"1px dashed var(--agd-stroke)",borderTop:"none",borderLeft:"none",transform:"rotate(45deg)",marginTop:-6}})]})}function uc({width:t,height:n}){const o=Math.min(n*.7,t*.3);return e.jsxs("div",{style:{height:"100%",display:"flex",alignItems:"center",gap:t*.08},children:[e.jsx(Je,{w:o,h:o,radius:o*.25}),e.jsx(T,{w:t*.45,h:Math.max(4,n*.2),strong:!0})]})}function hc({width:t,height:n}){const o=Math.max(2,Math.min(5,Math.floor(n/56)));return e.jsx("div",{style:{display:"flex",flexDirection:"column",height:"100%"},children:Array.from({length:o},(s,r)=>e.jsxs("div",{style:{borderBottom:"1px solid var(--agd-stroke)",padding:"8px 6px",display:"flex",alignItems:"center",justifyContent:"space-between",flex:r===0?2:1},children:[e.jsxs("div",{style:{display:"flex",alignItems:"center",gap:6},children:[e.jsx("span",{style:{fontSize:9,fontWeight:700,color:"var(--agd-stroke)"},children:"Q"}),e.jsx(T,{w:t*(.3+r*13%25/100),h:3,strong:!0})]}),e.jsx("span",{style:{fontSize:8,color:"var(--agd-stroke)"},children:r===0?"▼":"▶"})]},r))})}function mc({width:t,height:n}){const o=Math.max(2,Math.min(4,Math.floor(t/120))),s=Math.max(1,Math.min(3,Math.floor(n/120)));return e.jsx("div",{style:{display:"grid",gridTemplateColumns:`repeat(${o}, 1fr)`,gridTemplateRows:`repeat(${s}, 1fr)`,gap:4,height:"100%"},children:Array.from({length:o*s},(r,i)=>e.jsx("div",{style:{borderRadius:4,border:"1px dashed var(--agd-stroke)",background:"var(--agd-fill)",position:"relative",overflow:"hidden"},children:e.jsxs("svg",{width:"100%",height:"100%",viewBox:"0 0 100 100",preserveAspectRatio:"none",fill:"none",children:[e.jsx("line",{x1:"0",y1:"0",x2:"100",y2:"100",stroke:"var(--agd-stroke)",strokeWidth:"0.5"}),e.jsx("line",{x1:"100",y1:"0",x2:"0",y2:"100",stroke:"var(--agd-stroke)",strokeWidth:"0.5"})]})},i))})}function fc({width:t,height:n}){const o=Math.min(t,n);return e.jsxs("svg",{width:"100%",height:"100%",viewBox:`0 0 ${t} ${n}`,fill:"none",children:[e.jsx("rect",{x:"1",y:(n-o+2)/2,width:o-2,height:o-2,rx:o*.15,stroke:"var(--agd-stroke)",strokeWidth:"1.5"}),e.jsx("path",{d:`M${o*.25} ${n/2}l${o*.2} ${o*.2} ${o*.3}-${o*.35}`,stroke:"var(--agd-bar)",strokeWidth:"1.5",fill:"none",strokeLinecap:"round",strokeLinejoin:"round"})]})}function pc({width:t,height:n}){const o=Math.min(t,n)/2-1;return e.jsxs("svg",{width:"100%",height:"100%",viewBox:`0 0 ${t} ${n}`,fill:"none",children:[e.jsx("circle",{cx:t/2,cy:n/2,r:o,stroke:"var(--agd-stroke)",strokeWidth:"1.5"}),e.jsx("circle",{cx:t/2,cy:n/2,r:o*.45,fill:"var(--agd-bar)"})]})}function gc({width:t,height:n}){const o=Math.max(2,n*.12),s=Math.min(n*.35,10),r=t*.55;return e.jsxs("div",{style:{height:"100%",display:"flex",alignItems:"center",position:"relative"},children:[e.jsx("div",{style:{width:"100%",height:o,borderRadius:o/2,background:"var(--agd-fill)",border:"1px solid var(--agd-stroke)",position:"relative"},children:e.jsx("div",{style:{width:r,height:"100%",borderRadius:o/2,background:"var(--agd-bar)"}})}),e.jsx("div",{style:{position:"absolute",left:r-s,width:s*2,height:s*2,borderRadius:"50%",border:"1.5px solid var(--agd-stroke)",background:"var(--agd-fill)"}})]})}function yc({width:t,height:n}){const o=Math.min(36,n*.15),s=7,r=4,i=Math.min((t-16)/s,(n-o-40)/(r+1));return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column",gap:4},children:[e.jsxs("div",{style:{height:o,borderRadius:4,border:"1px dashed var(--agd-stroke)",background:"var(--agd-fill)",display:"flex",alignItems:"center",padding:"0 8px",justifyContent:"space-between"},children:[e.jsx(T,{w:"40%",h:2}),e.jsxs("svg",{width:"12",height:"12",viewBox:"0 0 16 16",fill:"none",children:[e.jsx("rect",{x:"2",y:"3",width:"12",height:"11",rx:"1",stroke:"var(--agd-stroke)",strokeWidth:"1"}),e.jsx("line",{x1:"2",y1:"6",x2:"14",y2:"6",stroke:"var(--agd-stroke)",strokeWidth:"0.5"})]})]}),e.jsxs("div",{style:{flex:1,borderRadius:6,border:"1px dashed var(--agd-stroke)",background:"var(--agd-fill)",display:"flex",flexDirection:"column"},children:[e.jsxs("div",{style:{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"4px 6px"},children:[e.jsx("span",{style:{fontSize:7,color:"var(--agd-stroke)"},children:"‹"}),e.jsx(T,{w:t*.25,h:2,strong:!0}),e.jsx("span",{style:{fontSize:7,color:"var(--agd-stroke)"},children:"›"})]}),e.jsx("div",{style:{display:"grid",gridTemplateColumns:`repeat(${s}, 1fr)`,gap:1,padding:"0 4px",flex:1},children:Array.from({length:s*r},(a,h)=>e.jsx("div",{style:{display:"flex",alignItems:"center",justifyContent:"center",height:i},children:e.jsx("div",{style:{width:i*.5,height:i*.5,borderRadius:"50%",background:h===10?"var(--agd-bar)":"transparent"},children:e.jsx("div",{style:{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center"},children:e.jsx("div",{style:{width:1.5,height:1.5,borderRadius:1,background:"var(--agd-bar-strong)",opacity:h===10?1:.25}})})})},h))})]})]})}function xc({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column",gap:n*.08,padding:4},children:[e.jsx("div",{style:{width:"100%",height:n*.2,borderRadius:4,background:"var(--agd-fill)"}}),e.jsx("div",{style:{width:"70%",height:Math.max(6,n*.1),borderRadius:3,background:"var(--agd-fill)"}}),e.jsx("div",{style:{width:"90%",height:Math.max(4,n*.06),borderRadius:3,background:"var(--agd-fill)"}}),e.jsx("div",{style:{width:"50%",height:Math.max(4,n*.06),borderRadius:3,background:"var(--agd-fill)"}})]})}function bc({width:t,height:n}){return e.jsx("div",{style:{height:"100%",display:"flex",alignItems:"center",gap:6},children:e.jsxs("div",{style:{height:"100%",flex:1,borderRadius:n/2,border:"1px solid var(--agd-stroke)",background:"var(--agd-fill)",display:"flex",alignItems:"center",padding:`0 ${n*.3}px`,gap:4},children:[e.jsx(T,{w:"60%",h:2,strong:!0}),e.jsx("div",{style:{width:Math.max(6,n*.3),height:Math.max(6,n*.3),borderRadius:"50%",border:"1px solid var(--agd-stroke)",flexShrink:0,marginLeft:"auto"}})]})})}function wc({width:t,height:n}){const o=Math.min(t,n);return e.jsx("svg",{width:"100%",height:"100%",viewBox:`0 0 ${t} ${n}`,fill:"none",children:e.jsx("path",{d:`M${t/2} ${(n-o)/2+o*.1}l${o*.12} ${o*.25} ${o*.28} ${o*.04}-${o*.2} ${o*.2} ${o*.05} ${o*.28}-${o*.25}-${o*.12}-${o*.25} ${o*.12} ${o*.05}-${o*.28}-${o*.2}-${o*.2} ${o*.28}-${o*.04}z`,stroke:"var(--agd-stroke)",strokeWidth:"1",fill:"var(--agd-fill)"})})}function vc({width:t,height:n}){const o=Math.min(t,n)/2-2;return e.jsxs("svg",{width:"100%",height:"100%",viewBox:`0 0 ${t} ${n}`,fill:"none",children:[e.jsx("circle",{cx:t/2,cy:n/2,r:o,stroke:"var(--agd-stroke)",strokeWidth:"1.5",opacity:".2"}),e.jsx("path",{d:`M${t/2} ${n/2-o}a${o} ${o} 0 0 1 ${o} ${o}`,stroke:"var(--agd-bar-strong)",strokeWidth:"1.5",strokeLinecap:"round"})]})}function kc({width:t,height:n}){const o=Math.min(36,n*.25,t*.12),s=Math.max(1,Math.min(3,Math.floor(n/80)));return e.jsx("div",{style:{display:"flex",flexDirection:"column",height:"100%",justifyContent:"space-around",padding:8},children:Array.from({length:s},(r,i)=>e.jsxs("div",{style:{display:"flex",gap:t*.04,alignItems:"flex-start"},children:[e.jsx(Je,{w:o,h:o,radius:o*.25}),e.jsxs("div",{style:{flex:1,display:"flex",flexDirection:"column",gap:4},children:[e.jsx(T,{w:`${40+i*13%20}%`,h:3,strong:!0}),e.jsx(T,{w:`${60+i*17%25}%`,h:2})]})]},i))})}function jc({width:t,height:n}){const o=Math.max(2,Math.min(4,Math.floor(t/120))),s=Math.min(36,n*.25);return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column",alignItems:"center",gap:n*.06,padding:n*.06},children:[e.jsx(T,{w:t*.3,h:4,strong:!0}),e.jsx("div",{style:{display:"flex",gap:t*.06,justifyContent:"center",flex:1,alignItems:"center"},children:Array.from({length:o},(r,i)=>e.jsxs("div",{style:{display:"flex",flexDirection:"column",alignItems:"center",gap:6},children:[e.jsx(vt,{size:s}),e.jsx(T,{w:t*.12,h:3,strong:!0}),e.jsx(T,{w:t*.08,h:2})]},i))})]})}function Sc({width:t,height:n}){const o=Math.max(2,Math.min(3,Math.floor(n/80)));return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column",alignItems:"center",padding:t*.06,gap:n*.04},children:[e.jsx(T,{w:t*.5,h:Math.max(5,n*.04),strong:!0}),e.jsx(T,{w:t*.35,h:2}),e.jsx("div",{style:{width:"100%",display:"flex",flexDirection:"column",gap:n*.03,marginTop:n*.04},children:Array.from({length:o},(s,r)=>e.jsxs("div",{style:{display:"flex",flexDirection:"column",gap:3},children:[e.jsx(T,{w:Math.min(60,t*.2),h:2}),e.jsx(Je,{w:"100%",h:Math.min(32,n*.1),radius:4})]},r))}),e.jsx(Je,{w:"100%",h:Math.min(36,n*.12),radius:6,style:{marginTop:n*.03,background:"var(--agd-bar)"}}),e.jsx(T,{w:t*.4,h:2})]})}function Cc({width:t,height:n}){return e.jsxs("div",{style:{height:"100%",display:"flex",flexDirection:"column",padding:t*.04,gap:n*.03},children:[e.jsx(T,{w:t*.4,h:4,strong:!0}),e.jsx(T,{w:t*.6,h:2}),e.jsxs("div",{style:{display:"flex",gap:6,marginTop:n*.03},children:[e.jsxs("div",{style:{flex:1,display:"flex",flexDirection:"column",gap:3},children:[e.jsx(T,{w:50,h:2}),e.jsx(Je,{w:"100%",h:Math.min(28,n*.1),radius:4})]}),e.jsxs("div",{style:{flex:1,display:"flex",flexDirection:"column",gap:3},children:[e.jsx(T,{w:40,h:2}),e.jsx(Je,{w:"100%",h:Math.min(28,n*.1),radius:4})]})]}),e.jsxs("div",{style:{display:"flex",flexDirection:"column",gap:3},children:[e.jsx(T,{w:50,h:2}),e.jsx(Je,{w:"100%",h:Math.min(28,n*.1),radius:4})]}),e.jsxs("div",{style:{display:"flex",flexDirection:"column",gap:3,flex:1},children:[e.jsx(T,{w:60,h:2}),e.jsx(Je,{w:"100%",h:"100%",radius:4})]}),e.jsx(Je,{w:Math.min(120,t*.3),h:Math.min(30,n*.1),radius:6,style:{alignSelf:"flex-end",background:"var(--agd-bar)"}})]})}var Mc={navigation:fa,hero:pa,sidebar:ga,footer:ya,modal:xa,card:ba,text:wa,image:va,table:ka,list:ja,button:Sa,input:Ca,form:Ma,tabs:$a,avatar:Ra,badge:Ea,header:Ia,section:Na,grid:La,dropdown:Ta,toggle:Da,search:Ba,toast:Pa,progress:Aa,chart:Oa,video:Fa,tooltip:Wa,breadcrumb:za,pagination:Ha,divider:Ya,accordion:Xa,carousel:Ua,pricing:Qa,testimonial:qa,cta:Ga,alert:Va,banner:Ka,stat:Ja,stepper:Za,tag:ec,rating:tc,map:nc,timeline:oc,fileUpload:sc,codeBlock:rc,calendar:ic,notification:lc,productCard:ac,profile:cc,drawer:dc,popover:_c,logo:uc,faq:hc,gallery:mc,checkbox:fc,radio:pc,slider:gc,datePicker:yc,skeleton:xc,chip:bc,icon:wc,spinner:vc,feature:kc,team:jc,login:Sc,contact:Cc};function $c({type:t,width:n,height:o,text:s}){const r=Mc[t];return r?e.jsx("div",{style:{width:"100%",height:"100%",padding:8,position:"relative",pointerEvents:"none"},children:e.jsx(r,{width:n,height:o,text:s})}):e.jsx("div",{style:{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center"},children:e.jsx("span",{style:{fontSize:10,fontWeight:600,color:"var(--agd-text-3)",textTransform:"uppercase",letterSpacing:"0.06em",opacity:.5},children:t})})}var Rc=`.styles-module__overlay___aWh-q svg[fill=none],
.styles-module__rearrangeOverlay___-3R3t svg[fill=none] {
  fill: none !important;
}
.styles-module__overlay___aWh-q svg[fill=none] :not([fill]),
.styles-module__rearrangeOverlay___-3R3t svg[fill=none] :not([fill]) {
  fill: none !important;
}

.styles-module__overlayExiting___iEmYr {
  opacity: 0 !important;
  transition: opacity 0.25s ease !important;
  pointer-events: none !important;
}

.styles-module__overlay___aWh-q {
  position: fixed;
  inset: 0;
  z-index: 99995;
  pointer-events: auto;
  cursor: default;
  animation: styles-module__overlayFadeIn___aECVy 0.15s ease;
  --agd-stroke: rgba(59, 130, 246, 0.35);
  --agd-fill: rgba(59, 130, 246, 0.06);
  --agd-bar: rgba(59, 130, 246, 0.18);
  --agd-bar-strong: rgba(59, 130, 246, 0.28);
  --agd-text-3: rgba(255, 255, 255, 0.6);
  --agd-surface: #fff;
}
.styles-module__overlay___aWh-q.styles-module__light___ORIft {
  --agd-surface: #fff;
}
.styles-module__overlay___aWh-q:not(.styles-module__light___ORIft) {
  --agd-surface: #141414;
}
.styles-module__overlay___aWh-q.styles-module__wireframe___itvQU {
  --agd-stroke: rgba(249, 115, 22, 0.35);
  --agd-fill: rgba(249, 115, 22, 0.06);
  --agd-bar: rgba(249, 115, 22, 0.18);
  --agd-bar-strong: rgba(249, 115, 22, 0.28);
}
.styles-module__overlay___aWh-q.styles-module__placing___45yD8 {
  cursor: crosshair;
}
.styles-module__overlay___aWh-q.styles-module__passthrough___xaFeE {
  pointer-events: none;
}

.styles-module__blankCanvas___t2Eue {
  position: fixed;
  inset: 0;
  z-index: 99994;
  background: #fff;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.25s ease;
}
.styles-module__blankCanvas___t2Eue.styles-module__visible___OKKqX {
  opacity: var(--canvas-opacity, 1);
  pointer-events: auto;
}
.styles-module__blankCanvas___t2Eue::after {
  content: "";
  position: absolute;
  inset: 0;
  background-image: radial-gradient(circle, rgba(0, 0, 0, 0.08) 1px, transparent 1px);
  background-size: 24px 24px;
  background-position: 12px 12px;
  pointer-events: none;
  transition: opacity 0.2s ease;
}
.styles-module__blankCanvas___t2Eue.styles-module__gridActive___OZ-cf::after {
  opacity: 1;
  background-image: radial-gradient(circle, rgba(0, 0, 0, 0.22) 1px, transparent 1px);
}

.styles-module__paletteHeader___-Q5gQ {
  padding: 0 1rem 0.375rem;
}

.styles-module__paletteHeaderTitle___oHqZC {
  font-size: 0.8125rem;
  font-weight: 500;
  color: #fff;
  letter-spacing: -0.0094em;
}
.styles-module__light___ORIft .styles-module__paletteHeaderTitle___oHqZC {
  color: rgba(0, 0, 0, 0.85);
}

.styles-module__paletteHeaderDesc___6i74T {
  font-size: 0.6875rem;
  font-weight: 300;
  color: rgba(255, 255, 255, 0.45);
  margin-top: 2px;
  line-height: 14px;
}
.styles-module__light___ORIft .styles-module__paletteHeaderDesc___6i74T {
  color: rgba(0, 0, 0, 0.45);
}
.styles-module__paletteHeaderDesc___6i74T a {
  color: rgba(255, 255, 255, 0.8);
  text-decoration: underline dotted;
  text-decoration-color: rgba(255, 255, 255, 0.2);
  text-underline-offset: 2px;
  transition: color 0.15s ease;
}
.styles-module__paletteHeaderDesc___6i74T a:hover {
  color: #fff;
}
.styles-module__light___ORIft .styles-module__paletteHeaderDesc___6i74T a {
  color: rgba(0, 0, 0, 0.6);
  text-decoration-color: rgba(0, 0, 0, 0.2);
}
.styles-module__light___ORIft .styles-module__paletteHeaderDesc___6i74T a:hover {
  color: rgba(0, 0, 0, 0.85);
}

.styles-module__wireframePurposeWrap___To-tS {
  display: grid;
  grid-template-rows: 1fr;
  transition: grid-template-rows 0.2s ease, opacity 0.15s ease;
  opacity: 1;
}
.styles-module__wireframePurposeWrap___To-tS.styles-module__collapsed___Ms9vS {
  grid-template-rows: 0fr;
  opacity: 0;
}

.styles-module__wireframePurposeInner___Lrahs {
  overflow: hidden;
}

.styles-module__wireframePurposeInput___7EtBN {
  display: block;
  width: calc(100% - 2rem);
  margin: 0.25rem 1rem 0.375rem;
  padding: 0.375rem 0.5rem;
  font-size: 0.8125rem;
  font-family: inherit;
  color: rgba(255, 255, 255, 0.85);
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 0.375rem;
  resize: none;
  outline: none;
  transition: border-color 0.15s ease;
  letter-spacing: -0.0094em;
}
.styles-module__wireframePurposeInput___7EtBN::placeholder {
  color: rgba(255, 255, 255, 0.3);
}
.styles-module__wireframePurposeInput___7EtBN:focus {
  border-color: rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.05);
}
.styles-module__light___ORIft .styles-module__wireframePurposeInput___7EtBN {
  color: rgba(0, 0, 0, 0.7);
  background: rgba(0, 0, 0, 0.03);
  border-color: rgba(0, 0, 0, 0.1);
}
.styles-module__light___ORIft .styles-module__wireframePurposeInput___7EtBN::placeholder {
  color: rgba(0, 0, 0, 0.3);
}
.styles-module__light___ORIft .styles-module__wireframePurposeInput___7EtBN:focus {
  border-color: rgba(0, 0, 0, 0.25);
  background: rgba(0, 0, 0, 0.05);
}

.styles-module__canvasToggle___-QqSy {
  width: calc(100% - 2rem);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  margin: 0.25rem 1rem 0.25rem;
  padding: 0.375rem 0.5rem;
  border-radius: 0.5rem;
  cursor: pointer;
  border: 1px dashed rgba(255, 255, 255, 0.1);
  background: transparent;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.styles-module__canvasToggle___-QqSy:hover {
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(255, 255, 255, 0.15);
}
.styles-module__canvasToggle___-QqSy.styles-module__active___hosp7 {
  background: #f97316;
  border-color: transparent;
  border-style: solid;
  box-shadow: none;
}
.styles-module__light___ORIft .styles-module__canvasToggle___-QqSy {
  border-color: rgba(0, 0, 0, 0.08);
}
.styles-module__light___ORIft .styles-module__canvasToggle___-QqSy:hover {
  background: rgba(0, 0, 0, 0.02);
  border-color: rgba(0, 0, 0, 0.12);
}
.styles-module__light___ORIft .styles-module__canvasToggle___-QqSy.styles-module__active___hosp7 {
  background: #f97316;
  border-color: transparent;
  border-style: solid;
  box-shadow: none;
}

.styles-module__canvasToggleIcon___7pJ82 {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.35);
}
.styles-module__active___hosp7 .styles-module__canvasToggleIcon___7pJ82 {
  color: rgba(255, 255, 255, 0.85);
}
.styles-module__light___ORIft .styles-module__canvasToggleIcon___7pJ82 {
  color: rgba(0, 0, 0, 0.25);
}
.styles-module__light___ORIft .styles-module__active___hosp7 .styles-module__canvasToggleIcon___7pJ82 {
  color: rgba(255, 255, 255, 0.85);
}

.styles-module__canvasToggleLabel___OanpY {
  font-size: 0.8125rem;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.6);
  letter-spacing: -0.0094em;
}
.styles-module__active___hosp7 .styles-module__canvasToggleLabel___OanpY {
  color: #fff;
}
.styles-module__light___ORIft .styles-module__canvasToggleLabel___OanpY {
  color: rgba(0, 0, 0, 0.5);
}
.styles-module__light___ORIft .styles-module__active___hosp7 .styles-module__canvasToggleLabel___OanpY {
  color: #fff;
}

.styles-module__placement___zcxv8 {
  position: absolute;
  border: 1.5px dashed rgba(59, 130, 246, 0.4);
  border-radius: 6px;
  background: rgba(59, 130, 246, 0.08);
  cursor: grab;
  transition: box-shadow 0.15s, border-color 0.15s, opacity 0.15s ease, transform 0.15s ease;
  -webkit-user-select: none;
  user-select: none;
  pointer-events: auto;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  animation: styles-module__placementEnter___TdRhf 0.25s cubic-bezier(0.34, 1.2, 0.64, 1);
}
.styles-module__placement___zcxv8:active {
  cursor: grabbing;
}
.styles-module__placement___zcxv8:hover {
  border-color: rgba(59, 130, 246, 0.5);
  background: rgba(59, 130, 246, 0.1);
  box-shadow: 0 2px 8px rgba(59, 130, 246, 0.12);
}
.styles-module__placement___zcxv8.styles-module__selected___6yrp6 {
  border-color: #3c82f7;
  border-style: solid;
  background: rgba(59, 130, 246, 0.1);
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.15), 0 2px 8px rgba(59, 130, 246, 0.15);
}
.styles-module__placement___zcxv8.styles-module__selected___6yrp6:hover {
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.15), 0 2px 8px rgba(59, 130, 246, 0.15);
}
.styles-module__wireframe___itvQU .styles-module__placement___zcxv8 {
  border-color: rgba(249, 115, 22, 0.4);
  background: rgba(249, 115, 22, 0.08);
}
.styles-module__wireframe___itvQU .styles-module__placement___zcxv8:hover {
  border-color: rgba(249, 115, 22, 0.5);
  background: rgba(249, 115, 22, 0.1);
  box-shadow: 0 2px 8px rgba(249, 115, 22, 0.12);
}
.styles-module__wireframe___itvQU .styles-module__placement___zcxv8.styles-module__selected___6yrp6 {
  border-color: #f97316;
  background: rgba(249, 115, 22, 0.1);
  box-shadow: 0 0 0 2px rgba(249, 115, 22, 0.15), 0 2px 8px rgba(249, 115, 22, 0.15);
}
.styles-module__wireframe___itvQU .styles-module__placement___zcxv8.styles-module__selected___6yrp6:hover {
  box-shadow: 0 0 0 2px rgba(249, 115, 22, 0.15), 0 2px 8px rgba(249, 115, 22, 0.15);
}
.styles-module__placement___zcxv8.styles-module__dragging___le6KZ {
  opacity: 0.85;
  z-index: 50;
}
.styles-module__placement___zcxv8.styles-module__exiting___YrM8F {
  opacity: 0;
  transform: scale(0.97);
  pointer-events: none;
  animation: none;
  transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.32, 0.72, 0, 1);
}

.styles-module__placementContent___f64A4 {
  width: 100%;
  height: 100%;
  overflow: hidden;
  pointer-events: none;
}

.styles-module__placementLabel___0KvWl {
  position: absolute;
  top: -18px;
  left: 0;
  font-size: 10px;
  font-weight: 600;
  color: rgba(59, 130, 246, 0.7);
  white-space: nowrap;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  text-shadow: 0 0 4px rgba(255, 255, 255, 0.8), 0 0 8px rgba(255, 255, 255, 0.5);
}
.styles-module__selected___6yrp6 .styles-module__placementLabel___0KvWl {
  color: #3c82f7;
}
.styles-module__wireframe___itvQU .styles-module__placementLabel___0KvWl {
  color: rgba(249, 115, 22, 0.7);
}
.styles-module__wireframe___itvQU .styles-module__selected___6yrp6 .styles-module__placementLabel___0KvWl {
  color: #f97316;
}

.styles-module__placementAnnotation___78pTr {
  position: absolute;
  bottom: -18px;
  left: 0;
  right: 0;
  font-weight: 450;
  color: rgba(0, 0, 0, 0.5);
  font-size: 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  text-shadow: 0 0 4px rgba(255, 255, 255, 0.9), 0 0 8px rgba(255, 255, 255, 0.6);
  opacity: 0;
  transform: translateY(-2px);
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.styles-module__placementAnnotation___78pTr.styles-module__annotationVisible___mrUyA {
  opacity: 1;
  transform: translateY(0);
}

.styles-module__sectionAnnotation___aUIs0 {
  position: absolute;
  bottom: -18px;
  left: 0;
  right: 0;
  font-weight: 450;
  color: rgba(59, 130, 246, 0.6);
  font-size: 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  text-shadow: 0 0 4px rgba(255, 255, 255, 0.9), 0 0 8px rgba(255, 255, 255, 0.6);
  opacity: 0;
  transform: translateY(-2px);
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.styles-module__sectionAnnotation___aUIs0.styles-module__annotationVisible___mrUyA {
  opacity: 1;
  transform: translateY(0);
}

.styles-module__handle___Ikbxm {
  position: absolute;
  width: 8px;
  height: 8px;
  background: #fff;
  border: 1.5px solid #3c82f7;
  border-radius: 2px;
  z-index: 12;
  box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.12);
  opacity: 0;
  transform: scale(0.3);
  pointer-events: none;
  will-change: opacity, transform;
  transition: opacity 0.2s ease-out, transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.styles-module__placement___zcxv8:hover .styles-module__handle___Ikbxm, .styles-module__sectionOutline___s0hy-:hover .styles-module__handle___Ikbxm, .styles-module__ghostOutline___po-kO:hover .styles-module__handle___Ikbxm, .styles-module__placement___zcxv8:active .styles-module__handle___Ikbxm, .styles-module__sectionOutline___s0hy-:active .styles-module__handle___Ikbxm, .styles-module__ghostOutline___po-kO:active .styles-module__handle___Ikbxm, .styles-module__selected___6yrp6 .styles-module__handle___Ikbxm {
  opacity: 1;
  transform: scale(1);
  pointer-events: auto;
}
.styles-module__sectionOutline___s0hy- .styles-module__handle___Ikbxm {
  border-color: inherit;
}
.styles-module__wireframe___itvQU .styles-module__handle___Ikbxm {
  border-color: #f97316;
}

.styles-module__handleNw___4TMIj {
  top: -4px;
  left: -4px;
  cursor: nw-resize;
}

.styles-module__handleNe___mnsTh {
  top: -4px;
  right: -4px;
  cursor: ne-resize;
}

.styles-module__handleSe___oSFnk {
  bottom: -4px;
  right: -4px;
  cursor: se-resize;
}

.styles-module__handleSw___pi--Z {
  bottom: -4px;
  left: -4px;
  cursor: sw-resize;
}

.styles-module__handleN___aBA-Q,
.styles-module__handleE___0hM5u,
.styles-module__handleS___JjDRv,
.styles-module__handleW___ERWGQ {
  opacity: 0 !important;
  pointer-events: none !important;
}

.styles-module__edgeHandle___XxXdT {
  position: absolute;
  z-index: 11;
  display: flex;
  align-items: center;
  justify-content: center;
}
.styles-module__edgeHandle___XxXdT::after {
  content: "";
  position: absolute;
  border-radius: 4px;
  background: #3c82f7;
}
.styles-module__wireframe___itvQU .styles-module__edgeHandle___XxXdT::after {
  background: #f97316;
}
.styles-module__edgeHandle___XxXdT::after {
  opacity: 0;
  transition: opacity 0.1s ease, transform 0.1s ease;
  transform: scale(0.8);
}
.styles-module__edgeHandle___XxXdT:hover::after {
  opacity: 0.85;
  transform: scale(1);
}
.styles-module__edgeHandle___XxXdT svg {
  position: relative;
  z-index: 1;
  opacity: 0;
  transition: opacity 0.1s ease;
  filter: drop-shadow(0 0 2px var(--agd-surface));
}
.styles-module__edgeHandle___XxXdT:hover svg {
  opacity: 1;
}

.styles-module__edgeN___-JJDj,
.styles-module__edgeS___66lMX {
  left: 12px;
  right: 12px;
  height: 12px;
  cursor: n-resize;
}
.styles-module__edgeN___-JJDj::after,
.styles-module__edgeS___66lMX::after {
  width: 24px;
  height: 4px;
}

.styles-module__edgeN___-JJDj {
  top: -6px;
}

.styles-module__edgeS___66lMX {
  bottom: -6px;
  cursor: s-resize;
}

.styles-module__edgeE___1bGDa,
.styles-module__edgeW___lHQNo {
  top: 12px;
  bottom: 12px;
  width: 12px;
  cursor: e-resize;
}
.styles-module__edgeE___1bGDa::after,
.styles-module__edgeW___lHQNo::after {
  width: 4px;
  height: 24px;
}

.styles-module__edgeE___1bGDa {
  right: -6px;
}

.styles-module__edgeW___lHQNo {
  left: -6px;
  cursor: w-resize;
}

.styles-module__deleteButton___LkGCb {
  position: absolute;
  top: -8px;
  right: -8px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(0, 0, 0, 0.08);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  color: rgba(0, 0, 0, 0.35);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  line-height: 1;
  z-index: 15;
  pointer-events: none;
  opacity: 0;
  transform: scale(0.8);
  will-change: opacity, transform;
  transition: opacity 0.2s ease-out, transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.12s ease, color 0.12s ease, border-color 0.12s ease, box-shadow 0.12s ease;
}
.styles-module__placement___zcxv8:hover .styles-module__deleteButton___LkGCb, .styles-module__selected___6yrp6 .styles-module__deleteButton___LkGCb, .styles-module__sectionOutline___s0hy-:hover .styles-module__deleteButton___LkGCb, .styles-module__sectionOutline___s0hy-.styles-module__selected___6yrp6 .styles-module__deleteButton___LkGCb, .styles-module__ghostOutline___po-kO:hover .styles-module__deleteButton___LkGCb, .styles-module__ghostOutline___po-kO.styles-module__selected___6yrp6 .styles-module__deleteButton___LkGCb {
  opacity: 1;
  transform: scale(1);
  pointer-events: auto;
}
.styles-module__deleteButton___LkGCb:hover {
  background: #ef4444;
  color: #fff;
  border-color: #ef4444;
  box-shadow: 0 1px 4px rgba(239, 68, 68, 0.3);
  transform: scale(1.1);
}
.styles-module__overlay___aWh-q:not(.styles-module__light___ORIft) .styles-module__deleteButton___LkGCb, .styles-module__rearrangeOverlay___-3R3t:not(.styles-module__light___ORIft) .styles-module__deleteButton___LkGCb {
  background: rgba(40, 40, 40, 0.9);
  border-color: rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.5);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
}
.styles-module__overlay___aWh-q:not(.styles-module__light___ORIft) .styles-module__deleteButton___LkGCb:hover, .styles-module__rearrangeOverlay___-3R3t:not(.styles-module__light___ORIft) .styles-module__deleteButton___LkGCb:hover {
  background: #ef4444;
  color: #fff;
  border-color: #ef4444;
}

.styles-module__drawBox___BrVAa {
  position: fixed;
  pointer-events: none;
  z-index: 99996;
  border: 2px solid #3c82f7;
  border-radius: 6px;
  background: rgba(59, 130, 246, 0.15);
}

.styles-module__selectBox___Iu8kB {
  position: fixed;
  pointer-events: none;
  z-index: 99996;
  border: 1px dashed #3c82f7;
  background: rgba(59, 130, 246, 0.08);
  border-radius: 2px;
}

.styles-module__sizeIndicator___7zJ4y {
  position: fixed;
  pointer-events: none;
  z-index: 100001;
  font-size: 10px;
  color: #fff;
  background: #3c82f7;
  padding: 2px 6px;
  border-radius: 4px;
  white-space: nowrap;
  font-weight: 500;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
}

.styles-module__guideLine___DUQY2 {
  pointer-events: none;
  z-index: 100001;
  background: #f0f;
  opacity: 0.5;
}

.styles-module__dragPreview___onPbU {
  position: fixed;
  z-index: 100002;
  pointer-events: none;
  border: 1.5px dashed #3c82f7;
  border-radius: 6px;
  background: rgba(59, 130, 246, 0.1);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  font-weight: 600;
  color: #3c82f7;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  box-shadow: 0 4px 16px rgba(59, 130, 246, 0.15);
  transition: width 0.08s ease, height 0.08s ease, opacity 0.08s ease;
}

.styles-module__dragPreviewWireframe___jsg0G {
  border-color: #f97316;
  background: rgba(249, 115, 22, 0.1);
  color: #f97316;
  box-shadow: 0 4px 16px rgba(249, 115, 22, 0.15);
}

.styles-module__palette___C7iSH {
  position: absolute;
  right: 5px;
  bottom: calc(100% + 0.5rem);
  width: 256px;
  overflow: hidden;
  background: #1c1c1c;
  border: none;
  border-radius: 1rem;
  padding: 13px 0 16px;
  box-shadow: 0 1px 8px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(0, 0, 0, 0.04);
  z-index: 100001;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  cursor: default;
  opacity: 0;
  filter: blur(5px);
}
.styles-module__palette___C7iSH .styles-module__paletteItem___6TlnA,
.styles-module__palette___C7iSH .styles-module__paletteItemLabel___6ncO4,
.styles-module__palette___C7iSH .styles-module__paletteSectionTitle___PqnjX,
.styles-module__palette___C7iSH .styles-module__paletteFooter___QYnAG {
  transition: background 0.25s ease, color 0.25s ease, border-color 0.25s ease;
}
.styles-module__palette___C7iSH {
  opacity: 0;
  transform: translateY(var(--panel-offset-y, 4px)) scale(0.98);
  transform-origin: var(--panel-origin, bottom right);
  filter: blur(2px);
  pointer-events: none;
  visibility: hidden;
  transition: opacity 120ms cubic-bezier(0.25, 0.46, 0.45, 0.94), transform 120ms cubic-bezier(0.25, 0.46, 0.45, 0.94), filter 120ms cubic-bezier(0.25, 0.46, 0.45, 0.94);
}
.styles-module__palette___C7iSH[data-panel-present=true] {
  visibility: visible;
}
.styles-module__palette___C7iSH[data-panel-open=true] {
  opacity: 1;
  transform: translateY(0) scale(1);
  filter: blur(0);
  pointer-events: auto;
  transition-duration: 160ms;
}
@media (prefers-reduced-motion: reduce) {
  .styles-module__palette___C7iSH {
    transition: none;
    transform: none;
    filter: none;
  }
}
.styles-module__palette___C7iSH.styles-module__light___ORIft {
  background: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08), 0 4px 16px rgba(0, 0, 0, 0.06), 0 0 0 1px rgba(0, 0, 0, 0.04);
}

.styles-module__paletteSection___V8DEA {
  padding: 0 1rem;
}
.styles-module__paletteSection___V8DEA + .styles-module__paletteSection___V8DEA {
  margin-top: 0.5rem;
  padding-top: 0.5rem;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}
.styles-module__light___ORIft .styles-module__paletteSection___V8DEA + .styles-module__paletteSection___V8DEA {
  border-top-color: rgba(0, 0, 0, 0.07);
}

.styles-module__paletteSectionTitle___PqnjX {
  font-size: 0.6875rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.5);
  letter-spacing: -0.0094em;
  padding: 0 0 3px 3px;
}
.styles-module__light___ORIft .styles-module__paletteSectionTitle___PqnjX {
  color: rgba(0, 0, 0, 0.4);
}

.styles-module__paletteItem___6TlnA {
  width: 100%;
  text-align: left;
  background: transparent;
  display: flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.25rem 0.25rem;
  margin-bottom: 1px;
  border-radius: 0.375rem;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
  border: 1px solid transparent;
  -webkit-user-select: none;
  user-select: none;
  min-height: 24px;
}
.styles-module__paletteItem___6TlnA:hover {
  background: rgba(255, 255, 255, 0.1);
}
.styles-module__paletteItem___6TlnA.styles-module__active___hosp7 {
  background: #3c82f7;
  border-color: transparent;
}
.styles-module__paletteItem___6TlnA.styles-module__wireframe___itvQU.styles-module__active___hosp7 {
  background: #f97316;
}
.styles-module__light___ORIft .styles-module__paletteItem___6TlnA:hover {
  background: rgba(0, 0, 0, 0.05);
}
.styles-module__light___ORIft .styles-module__paletteItem___6TlnA.styles-module__active___hosp7 {
  background: #3c82f7;
  border-color: transparent;
}
.styles-module__light___ORIft .styles-module__paletteItem___6TlnA.styles-module__wireframe___itvQU.styles-module__active___hosp7 {
  background: #f97316;
}

.styles-module__paletteItemIcon___0NPQK {
  width: 20px;
  height: 16px;
  border-radius: 2px;
  border: 1px dashed rgba(255, 255, 255, 0.15);
  background: rgba(255, 255, 255, 0.04);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
  color: rgba(255, 255, 255, 0.45);
}
.styles-module__paletteItemIcon___0NPQK svg {
  display: block;
  width: 20px;
  height: 16px;
}
.styles-module__active___hosp7 .styles-module__paletteItemIcon___0NPQK {
  border-color: rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
}
.styles-module__light___ORIft .styles-module__paletteItemIcon___0NPQK {
  border-color: rgba(0, 0, 0, 0.12);
  background: rgba(0, 0, 0, 0.02);
  color: rgba(0, 0, 0, 0.4);
}
.styles-module__light___ORIft .styles-module__active___hosp7 .styles-module__paletteItemIcon___0NPQK {
  border-color: rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
}

.styles-module__paletteItemLabel___6ncO4 {
  font-size: 0.8125rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.85);
  letter-spacing: -0.0094em;
  line-height: 1;
  min-width: 0;
}
.styles-module__active___hosp7 .styles-module__paletteItemLabel___6ncO4 {
  color: #fff;
  font-weight: 600;
}
.styles-module__light___ORIft .styles-module__paletteItemLabel___6ncO4 {
  color: rgba(0, 0, 0, 0.7);
}
.styles-module__light___ORIft .styles-module__active___hosp7 .styles-module__paletteItemLabel___6ncO4 {
  color: #fff;
  font-weight: 600;
}

.styles-module__placeScroll___7sClM {
  max-height: 240px;
  overflow-y: auto;
  overflow-x: hidden;
  padding-top: 0.25rem;
}
.styles-module__placeScroll___7sClM.styles-module__fadeTop___KT9tF {
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, black 32px);
  mask-image: linear-gradient(to bottom, transparent 0, black 32px);
}
.styles-module__placeScroll___7sClM.styles-module__fadeBottom___x3ShT {
  -webkit-mask-image: linear-gradient(to bottom, black calc(100% - 32px), transparent 100%);
  mask-image: linear-gradient(to bottom, black calc(100% - 32px), transparent 100%);
}
.styles-module__placeScroll___7sClM.styles-module__fadeTop___KT9tF.styles-module__fadeBottom___x3ShT {
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, black 32px, black calc(100% - 32px), transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0, black 32px, black calc(100% - 32px), transparent 100%);
}
.styles-module__placeScroll___7sClM::-webkit-scrollbar {
  width: 3px;
}
.styles-module__placeScroll___7sClM::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.12);
  border-radius: 2px;
}
.styles-module__light___ORIft .styles-module__placeScroll___7sClM::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.1);
}

.styles-module__paletteFooterWrap___71-fI {
  display: grid;
  grid-template-rows: 1fr;
  transition: grid-template-rows 0.25s cubic-bezier(0.32, 0.72, 0, 1);
}
.styles-module__paletteFooterWrap___71-fI.styles-module__footerHidden___fJUik {
  grid-template-rows: 0fr;
}

.styles-module__paletteFooterInnerContent___VC26h {
  opacity: 1;
  transform: translateY(0);
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.styles-module__footerHidden___fJUik .styles-module__paletteFooterInnerContent___VC26h {
  opacity: 0;
  transform: translateY(4px);
}

.styles-module__paletteFooterInner___dfylY {
  overflow: hidden;
}

.styles-module__paletteFooter___QYnAG {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 24px;
  padding: 0 1rem;
  margin-top: 0.5rem;
  padding-top: 0.5rem;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}
.styles-module__light___ORIft .styles-module__paletteFooter___QYnAG {
  border-top-color: rgba(0, 0, 0, 0.07);
}

.styles-module__paletteFooterCount___D3Fia {
  font-size: 0.8125rem;
  font-weight: 400;
  letter-spacing: -0.0094em;
  color: rgba(255, 255, 255, 0.5);
}
.styles-module__light___ORIft .styles-module__paletteFooterCount___D3Fia {
  color: rgba(0, 0, 0, 0.5);
}

.styles-module__paletteFooterClear___ybBoa {
  font-size: 0.8125rem;
  font-weight: 400;
  letter-spacing: -0.0094em;
  color: rgba(255, 255, 255, 0.5);
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  font-family: inherit;
  transition: color 0.15s ease;
}
.styles-module__paletteFooterClear___ybBoa:hover {
  color: rgba(255, 255, 255, 0.7);
}
.styles-module__light___ORIft .styles-module__paletteFooterClear___ybBoa {
  color: rgba(0, 0, 0, 0.5);
}
.styles-module__light___ORIft .styles-module__paletteFooterClear___ybBoa:hover {
  color: rgba(0, 0, 0, 0.6);
}

.styles-module__paletteFooterActions___fLzv8 {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.styles-module__rollingWrap___S75jM {
  display: inline-block;
  overflow: hidden;
  height: 1.15em;
  position: relative;
  vertical-align: bottom;
}

.styles-module__rollingNum___1RKDx {
  position: absolute;
  left: 0;
  top: 0;
}

.styles-module__exitUp___AFDRW {
  animation: styles-module__numExitUp___FRQqx 0.25s cubic-bezier(0.32, 0.72, 0, 1) forwards;
}

.styles-module__enterUp___CPlXb {
  animation: styles-module__numEnterUp___2Yd-w 0.25s cubic-bezier(0.32, 0.72, 0, 1) forwards;
}

.styles-module__exitDown___-1yAy {
  animation: styles-module__numExitDown___xm5by 0.25s cubic-bezier(0.32, 0.72, 0, 1) forwards;
}

.styles-module__enterDown___DDuFR {
  animation: styles-module__numEnterDown___hpxBk 0.25s cubic-bezier(0.32, 0.72, 0, 1) forwards;
}

@keyframes styles-module__numExitUp___FRQqx {
  from {
    transform: translateY(0);
    opacity: 1;
  }
  to {
    transform: translateY(-110%);
    opacity: 0;
  }
}
@keyframes styles-module__numEnterUp___2Yd-w {
  from {
    transform: translateY(110%);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}
@keyframes styles-module__numExitDown___xm5by {
  from {
    transform: translateY(0);
    opacity: 1;
  }
  to {
    transform: translateY(110%);
    opacity: 0;
  }
}
@keyframes styles-module__numEnterDown___hpxBk {
  from {
    transform: translateY(-110%);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}
.styles-module__rearrangeOverlay___-3R3t {
  position: fixed;
  inset: 0;
  z-index: 99995;
  pointer-events: none;
  cursor: default;
  -webkit-user-select: none;
  user-select: none;
  animation: styles-module__overlayFadeIn___aECVy 0.15s ease;
}

.styles-module__hoverHighlight___8eT-v {
  position: fixed;
  pointer-events: none;
  z-index: 99994;
  border: 2px dashed rgba(59, 130, 246, 0.5);
  border-radius: 4px;
  background: rgba(59, 130, 246, 0.06);
  animation: styles-module__highlightFadeIn___Lg7KY 0.12s ease;
}

.styles-module__sectionOutline___s0hy- {
  position: fixed;
  border: 2px solid;
  border-radius: 4px;
  cursor: grab;
}
.styles-module__sectionOutline___s0hy-:active {
  cursor: grabbing;
}
.styles-module__sectionOutline___s0hy- {
  transition: box-shadow 0.15s, border-color 0.3s, background-color 0.3s, border-style 0s;
  -webkit-user-select: none;
  user-select: none;
  pointer-events: auto;
  animation: styles-module__sectionEnter___-8BXT 0.2s ease;
}
.styles-module__sectionOutline___s0hy-:hover {
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.1), 0 4px 12px rgba(0, 0, 0, 0.15);
}
.styles-module__sectionOutline___s0hy-.styles-module__selected___6yrp6 {
  border-style: solid;
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.15), 0 2px 8px rgba(59, 130, 246, 0.15);
}
.styles-module__sectionOutline___s0hy-.styles-module__selected___6yrp6:hover {
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.15), 0 2px 8px rgba(59, 130, 246, 0.15);
}
.styles-module__sectionOutline___s0hy-.styles-module__settled___b5U5o:not(.styles-module__selected___6yrp6) {
  border: 1.5px dashed rgba(150, 150, 150, 0.35);
  background-color: transparent !important;
  box-shadow: none;
}
.styles-module__sectionOutline___s0hy-.styles-module__settled___b5U5o:not(.styles-module__selected___6yrp6):hover {
  border-color: rgba(150, 150, 150, 0.6);
  box-shadow: none;
}
.styles-module__sectionOutline___s0hy-.styles-module__settled___b5U5o:not(.styles-module__selected___6yrp6) .styles-module__sectionLabel___F80HQ {
  opacity: 0;
  transition: opacity 0.15s ease;
}
.styles-module__sectionOutline___s0hy-.styles-module__settled___b5U5o:not(.styles-module__selected___6yrp6):hover .styles-module__sectionLabel___F80HQ {
  opacity: 1;
}
.styles-module__sectionOutline___s0hy-.styles-module__settled___b5U5o:not(.styles-module__selected___6yrp6) .styles-module__movedBadge___s8z-q,
.styles-module__sectionOutline___s0hy-.styles-module__settled___b5U5o:not(.styles-module__selected___6yrp6) .styles-module__sectionDimensions___RcJSL {
  opacity: 0;
  transition: opacity 0.15s ease;
}
.styles-module__sectionOutline___s0hy-.styles-module__settled___b5U5o:not(.styles-module__selected___6yrp6):hover .styles-module__sectionDimensions___RcJSL {
  opacity: 1;
}
.styles-module__sectionOutline___s0hy-.styles-module__exiting___YrM8F {
  opacity: 0;
  transform: scale(0.97);
  pointer-events: none;
  animation: none;
  transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.32, 0.72, 0, 1);
}

.styles-module__sectionLabel___F80HQ {
  position: absolute;
  top: 4px;
  left: 4px;
  font-size: 10px;
  font-weight: 600;
  color: #fff;
  padding: 2px 8px;
  border-radius: 4px;
  white-space: nowrap;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
  max-width: calc(100% - 8px);
  overflow: hidden;
  text-overflow: ellipsis;
}

.styles-module__movedBadge___s8z-q {
  position: absolute;
  bottom: 22px;
  right: 4px;
  font-size: 9px;
  font-weight: 700;
  color: #fff;
  background: #22c55e;
  padding: 2px 6px;
  border-radius: 4px;
  white-space: nowrap;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
  opacity: 0;
  transform: scale(0.8);
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.styles-module__movedBadge___s8z-q.styles-module__badgeVisible___npbdS {
  opacity: 1;
  transform: scale(1);
  transition: opacity 0.2s cubic-bezier(0.34, 1.2, 0.64, 1), transform 0.2s cubic-bezier(0.34, 1.2, 0.64, 1);
}

.styles-module__resizedBadge___u51V8 {
  background: #3c82f7;
  bottom: 40px;
}

.styles-module__sectionDimensions___RcJSL {
  position: absolute;
  bottom: 4px;
  right: 4px;
  font-size: 9px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.7);
  background: rgba(0, 0, 0, 0.5);
  padding: 1px 5px;
  border-radius: 3px;
  white-space: nowrap;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
.styles-module__light___ORIft .styles-module__sectionDimensions___RcJSL {
  color: rgba(0, 0, 0, 0.5);
  background: rgba(255, 255, 255, 0.7);
}

.styles-module__wireframeNotice___4GJyB {
  position: fixed;
  bottom: 16px;
  left: 24px;
  z-index: 99995;
  font-size: 9.5px;
  font-weight: 400;
  color: rgba(0, 0, 0, 0.4);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  pointer-events: auto;
  animation: styles-module__overlayFadeIn___aECVy 0.3s ease;
  line-height: 1.5;
  max-width: 280px;
}

.styles-module__wireframeOpacityRow___CJXzi {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.styles-module__wireframeOpacityLabel___afkfT {
  font-size: 9px;
  font-weight: 500;
  color: rgba(0, 0, 0, 0.32);
  letter-spacing: 0.02em;
  white-space: nowrap;
  -webkit-user-select: none;
  user-select: none;
}

.styles-module__wireframeOpacitySlider___YcoEs {
  -webkit-appearance: none;
  appearance: none;
  width: 56px;
  height: 4px;
  background: rgba(0, 0, 0, 0.08);
  border-radius: 2px;
  outline: none;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.15s ease;
}
.styles-module__wireframeOpacitySlider___YcoEs:hover {
  background: rgba(0, 0, 0, 0.13);
}
.styles-module__wireframeOpacitySlider___YcoEs::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #f97316;
  cursor: pointer;
  transition: background 0.15s ease;
}
.styles-module__wireframeOpacitySlider___YcoEs::-webkit-slider-thumb:hover {
  background: rgb(88.0082041185%, 37.39404381%, 2.2663056855%);
}
.styles-module__wireframeOpacitySlider___YcoEs::-moz-range-thumb {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #f97316;
  border: none;
  cursor: pointer;
}
.styles-module__wireframeOpacitySlider___YcoEs::-moz-range-track {
  background: rgba(0, 0, 0, 0.08);
  height: 4px;
  border-radius: 2px;
}

.styles-module__wireframeNoticeTitleRow___PJqyG {
  display: flex;
  align-items: center;
  gap: 0;
  margin-bottom: 2px;
}

.styles-module__wireframeNoticeTitle___okr08 {
  font-weight: 600;
  color: rgba(0, 0, 0, 0.55);
}

.styles-module__wireframeNoticeDivider___PNKQ6 {
  width: 1px;
  height: 8px;
  background: rgba(0, 0, 0, 0.12);
  margin: 0 8px;
  flex-shrink: 0;
}

.styles-module__wireframeStartOver___YFk-I {
  font-size: 9.5px;
  font-weight: 500;
  color: rgba(0, 0, 0, 0.35);
  cursor: pointer;
  background: none;
  border: none;
  padding: 0;
  font-family: inherit;
  text-decoration: none;
  transition: color 0.12s ease;
  white-space: nowrap;
}
.styles-module__wireframeStartOver___YFk-I:hover {
  color: rgba(0, 0, 0, 0.6);
}

.styles-module__ghostOutline___po-kO {
  position: fixed;
  border: 1.5px dashed rgba(59, 130, 246, 0.4);
  border-radius: 4px;
  background: rgba(59, 130, 246, 0.04);
  cursor: grab;
  opacity: 0.5;
  -webkit-user-select: none;
  user-select: none;
  pointer-events: auto;
  animation: styles-module__ghostEnter___EC3Mb 0.25s ease;
  transition: box-shadow 0.15s, border-color 0.3s, opacity 0.25s;
}
.styles-module__ghostOutline___po-kO:active {
  cursor: grabbing;
}
.styles-module__ghostOutline___po-kO:hover {
  opacity: 0.7;
  box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.1), 0 4px 12px rgba(0, 0, 0, 0.08);
}
.styles-module__ghostOutline___po-kO.styles-module__selected___6yrp6 {
  opacity: 1;
  border-style: solid;
  border-width: 2px;
  border-color: #3c82f7;
  background: rgba(59, 130, 246, 0.08);
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.15), 0 2px 8px rgba(59, 130, 246, 0.15);
}
.styles-module__ghostOutline___po-kO.styles-module__exiting___YrM8F {
  opacity: 0;
  transform: scale(0.97);
  pointer-events: none;
  animation: none;
  transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.32, 0.72, 0, 1);
}

.styles-module__ghostBadge___tsQUK {
  position: absolute;
  bottom: calc(100% + 4px);
  left: -1px;
  font-size: 9px;
  font-weight: 600;
  color: rgba(59, 130, 246, 0.9);
  background: rgba(59, 130, 246, 0.08);
  border: 1px solid rgba(59, 130, 246, 0.2);
  padding: 1px 5px;
  border-radius: 3px;
  white-space: nowrap;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  letter-spacing: 0.02em;
  line-height: 1.2;
  animation: styles-module__badgeSlideIn___typJ7 0.2s ease both;
}

@keyframes styles-module__badgeSlideIn___typJ7 {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.styles-module__ghostBadgeExtra___6CVoD {
  display: inline;
  animation: styles-module__badgeExtraIn___i4W8F 0.2s ease both;
}

@keyframes styles-module__badgeExtraIn___i4W8F {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
.styles-module__originalOutline___Y6DD1 {
  position: fixed;
  border: 1.5px dashed rgba(150, 150, 150, 0.3);
  border-radius: 4px;
  background: transparent;
  pointer-events: none;
  -webkit-user-select: none;
  user-select: none;
  animation: styles-module__sectionEnter___-8BXT 0.2s ease;
}

.styles-module__originalLabel___HqI9g {
  position: absolute;
  top: 4px;
  left: 4px;
  font-size: 9px;
  font-weight: 500;
  color: rgba(150, 150, 150, 0.5);
  padding: 1px 6px;
  border-radius: 3px;
  white-space: nowrap;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  background: rgba(150, 150, 150, 0.08);
}

.styles-module__connectorSvg___Lovld {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  z-index: 99996;
}

.styles-module__connectorLine___XeWh- {
  transition: opacity 0.2s ease;
  animation: styles-module__connectorDraw___8sK5I 0.3s ease both;
}

.styles-module__connectorDot___yvf7C {
  transform-box: fill-box;
  transform-origin: center;
  animation: styles-module__connectorDotIn___NwTUq 0.25s cubic-bezier(0.34, 1.56, 0.64, 1) 0.15s both;
}

@keyframes styles-module__connectorDraw___8sK5I {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes styles-module__connectorDotIn___NwTUq {
  from {
    transform: scale(0);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}
.styles-module__connectorExiting___2lLOs {
  animation: styles-module__connectorOut___5QoPl 0.2s ease forwards;
}
.styles-module__connectorExiting___2lLOs .styles-module__connectorDot___yvf7C {
  animation: styles-module__connectorDotOut___FEq7e 0.2s ease forwards;
}

@keyframes styles-module__connectorOut___5QoPl {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
@keyframes styles-module__connectorDotOut___FEq7e {
  from {
    transform: scale(1);
    opacity: 1;
  }
  to {
    transform: scale(0);
    opacity: 0;
  }
}
@keyframes styles-module__placementEnter___TdRhf {
  from {
    opacity: 0;
    transform: scale(0.85);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
@keyframes styles-module__sectionEnter___-8BXT {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
@keyframes styles-module__highlightFadeIn___Lg7KY {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes styles-module__overlayFadeIn___aECVy {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes styles-module__ghostEnter___EC3Mb {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 0.6;
    transform: scale(1);
  }
}
.styles-module__canvasToggle___-QqSy:focus-visible,
.styles-module__paletteItem___6TlnA:focus-visible {
  outline: 2px solid var(--agentation-color-accent);
  outline-offset: -2px;
}`,E={overlay:"styles-module__overlay___aWh-q",rearrangeOverlay:"styles-module__rearrangeOverlay___-3R3t",overlayExiting:"styles-module__overlayExiting___iEmYr",overlayFadeIn:"styles-module__overlayFadeIn___aECVy",light:"styles-module__light___ORIft",wireframe:"styles-module__wireframe___itvQU",placing:"styles-module__placing___45yD8",passthrough:"styles-module__passthrough___xaFeE",blankCanvas:"styles-module__blankCanvas___t2Eue",visible:"styles-module__visible___OKKqX",gridActive:"styles-module__gridActive___OZ-cf",paletteHeader:"styles-module__paletteHeader___-Q5gQ",paletteHeaderTitle:"styles-module__paletteHeaderTitle___oHqZC",paletteHeaderDesc:"styles-module__paletteHeaderDesc___6i74T",wireframePurposeWrap:"styles-module__wireframePurposeWrap___To-tS",collapsed:"styles-module__collapsed___Ms9vS",wireframePurposeInner:"styles-module__wireframePurposeInner___Lrahs",wireframePurposeInput:"styles-module__wireframePurposeInput___7EtBN",canvasToggle:"styles-module__canvasToggle___-QqSy",active:"styles-module__active___hosp7",canvasToggleIcon:"styles-module__canvasToggleIcon___7pJ82",canvasToggleLabel:"styles-module__canvasToggleLabel___OanpY",placement:"styles-module__placement___zcxv8",placementEnter:"styles-module__placementEnter___TdRhf",selected:"styles-module__selected___6yrp6",dragging:"styles-module__dragging___le6KZ",exiting:"styles-module__exiting___YrM8F",placementContent:"styles-module__placementContent___f64A4",placementLabel:"styles-module__placementLabel___0KvWl",placementAnnotation:"styles-module__placementAnnotation___78pTr",annotationVisible:"styles-module__annotationVisible___mrUyA",sectionAnnotation:"styles-module__sectionAnnotation___aUIs0",handle:"styles-module__handle___Ikbxm",sectionOutline:"styles-module__sectionOutline___s0hy-",ghostOutline:"styles-module__ghostOutline___po-kO",handleNw:"styles-module__handleNw___4TMIj",handleNe:"styles-module__handleNe___mnsTh",handleSe:"styles-module__handleSe___oSFnk",handleSw:"styles-module__handleSw___pi--Z",handleN:"styles-module__handleN___aBA-Q",handleE:"styles-module__handleE___0hM5u",handleS:"styles-module__handleS___JjDRv",handleW:"styles-module__handleW___ERWGQ",edgeHandle:"styles-module__edgeHandle___XxXdT",edgeN:"styles-module__edgeN___-JJDj",edgeS:"styles-module__edgeS___66lMX",edgeE:"styles-module__edgeE___1bGDa",edgeW:"styles-module__edgeW___lHQNo",deleteButton:"styles-module__deleteButton___LkGCb",drawBox:"styles-module__drawBox___BrVAa",selectBox:"styles-module__selectBox___Iu8kB",sizeIndicator:"styles-module__sizeIndicator___7zJ4y",guideLine:"styles-module__guideLine___DUQY2",dragPreview:"styles-module__dragPreview___onPbU",dragPreviewWireframe:"styles-module__dragPreviewWireframe___jsg0G",palette:"styles-module__palette___C7iSH",paletteItem:"styles-module__paletteItem___6TlnA",paletteItemLabel:"styles-module__paletteItemLabel___6ncO4",paletteSectionTitle:"styles-module__paletteSectionTitle___PqnjX",paletteFooter:"styles-module__paletteFooter___QYnAG",paletteSection:"styles-module__paletteSection___V8DEA",paletteItemIcon:"styles-module__paletteItemIcon___0NPQK",placeScroll:"styles-module__placeScroll___7sClM",fadeTop:"styles-module__fadeTop___KT9tF",fadeBottom:"styles-module__fadeBottom___x3ShT",paletteFooterWrap:"styles-module__paletteFooterWrap___71-fI",footerHidden:"styles-module__footerHidden___fJUik",paletteFooterInnerContent:"styles-module__paletteFooterInnerContent___VC26h",paletteFooterInner:"styles-module__paletteFooterInner___dfylY",paletteFooterCount:"styles-module__paletteFooterCount___D3Fia",paletteFooterClear:"styles-module__paletteFooterClear___ybBoa",paletteFooterActions:"styles-module__paletteFooterActions___fLzv8",rollingWrap:"styles-module__rollingWrap___S75jM",rollingNum:"styles-module__rollingNum___1RKDx",exitUp:"styles-module__exitUp___AFDRW",numExitUp:"styles-module__numExitUp___FRQqx",enterUp:"styles-module__enterUp___CPlXb",numEnterUp:"styles-module__numEnterUp___2Yd-w",exitDown:"styles-module__exitDown___-1yAy",numExitDown:"styles-module__numExitDown___xm5by",enterDown:"styles-module__enterDown___DDuFR",numEnterDown:"styles-module__numEnterDown___hpxBk",hoverHighlight:"styles-module__hoverHighlight___8eT-v",highlightFadeIn:"styles-module__highlightFadeIn___Lg7KY",sectionEnter:"styles-module__sectionEnter___-8BXT",settled:"styles-module__settled___b5U5o",sectionLabel:"styles-module__sectionLabel___F80HQ",movedBadge:"styles-module__movedBadge___s8z-q",sectionDimensions:"styles-module__sectionDimensions___RcJSL",badgeVisible:"styles-module__badgeVisible___npbdS",resizedBadge:"styles-module__resizedBadge___u51V8",wireframeNotice:"styles-module__wireframeNotice___4GJyB",wireframeOpacityRow:"styles-module__wireframeOpacityRow___CJXzi",wireframeOpacityLabel:"styles-module__wireframeOpacityLabel___afkfT",wireframeOpacitySlider:"styles-module__wireframeOpacitySlider___YcoEs",wireframeNoticeTitleRow:"styles-module__wireframeNoticeTitleRow___PJqyG",wireframeNoticeTitle:"styles-module__wireframeNoticeTitle___okr08",wireframeNoticeDivider:"styles-module__wireframeNoticeDivider___PNKQ6",wireframeStartOver:"styles-module__wireframeStartOver___YFk-I",ghostEnter:"styles-module__ghostEnter___EC3Mb",ghostBadge:"styles-module__ghostBadge___tsQUK",badgeSlideIn:"styles-module__badgeSlideIn___typJ7",ghostBadgeExtra:"styles-module__ghostBadgeExtra___6CVoD",badgeExtraIn:"styles-module__badgeExtraIn___i4W8F",originalOutline:"styles-module__originalOutline___Y6DD1",originalLabel:"styles-module__originalLabel___HqI9g",connectorSvg:"styles-module__connectorSvg___Lovld",connectorLine:"styles-module__connectorLine___XeWh-",connectorDraw:"styles-module__connectorDraw___8sK5I",connectorDot:"styles-module__connectorDot___yvf7C",connectorDotIn:"styles-module__connectorDotIn___NwTUq",connectorExiting:"styles-module__connectorExiting___2lLOs",connectorOut:"styles-module__connectorOut___5QoPl",connectorDotOut:"styles-module__connectorDotOut___FEq7e"},Fn=24,Ho=5;function ti(t,n,o,s,r){let i=1/0,a=1/0;const h=t.x,d=t.x+t.width,y=t.x+t.width/2,p=t.y,f=t.y+t.height,b=t.y+t.height/2,R=!s,v=R?[h,d,y]:[...s.left?[h]:[],...s.right?[d]:[]],D=R?[p,f,b]:[...s.top?[p]:[],...s.bottom?[f]:[]],w=[];for(const ne of n)o.has(ne.id)||w.push(ne);r&&w.push(...r);for(const ne of w){const z=ne.x,ve=ne.x+ne.width,Q=ne.x+ne.width/2,V=ne.y,oe=ne.y+ne.height,ot=ne.y+ne.height/2;for(const $e of v)for(const Fe of[z,ve,Q]){const Re=Fe-$e;Math.abs(Re)<Ho&&Math.abs(Re)<Math.abs(i)&&(i=Re)}for(const $e of D)for(const Fe of[V,oe,ot]){const Re=Fe-$e;Math.abs(Re)<Ho&&Math.abs(Re)<Math.abs(a)&&(a=Re)}}const N=Math.abs(i)<Ho?i:0,G=Math.abs(a)<Ho?a:0,M=[],A=new Set,Me=h+N,Ne=d+N,U=y+N,Oe=p+G,F=f+G,me=b+G;for(const ne of w){const z=ne.x,ve=ne.x+ne.width,Q=ne.x+ne.width/2,V=ne.y,oe=ne.y+ne.height,ot=ne.y+ne.height/2;for(const $e of[z,Q,ve])for(const Fe of[Me,U,Ne])if(Math.abs(Fe-$e)<.5){const Re=`x:${Math.round($e)}`;A.has(Re)||(A.add(Re),M.push({axis:"x",pos:$e}))}for(const $e of[V,ot,oe])for(const Fe of[Oe,me,F])if(Math.abs(Fe-$e)<.5){const Re=`y:${Math.round($e)}`;A.has(Re)||(A.add(Re),M.push({axis:"y",pos:$e}))}}return{dx:N,dy:G,guides:M}}function ni(){return`dp-${Date.now()}-${Math.random().toString(36).slice(2,7)}`}function Ec({placements:t,onChange:n,activeComponent:o,onActiveComponentChange:s,isDarkMode:r,exiting:i,onInteractionChange:a,className:h,passthrough:d,extraSnapRects:y,onSelectionChange:p,deselectSignal:f,onDragMove:b,onDragEnd:R,clearingPlacements:v,wireframe:D}){const[w,N]=l.useState(new Set),[G,M]=l.useState(null),[A,Me]=l.useState(null),[Ne,U]=l.useState(null),[Oe,F]=l.useState([]),[me,ne]=l.useState(null),[z,ve]=l.useState(!1),Q=l.useRef(!1),[V,oe]=l.useState(new Set),ot=l.useRef(new Map),$e=l.useRef(null),Fe=l.useRef(null),Re=l.useRef(t);Re.current=t;const Ze=l.useRef(p);Ze.current=p;const ht=l.useRef(b);ht.current=b;const kt=l.useRef(R);kt.current=R;const xe=l.useRef(f);l.useEffect(()=>{f!==xe.current&&(xe.current=f,N(new Set))},[f]),l.useEffect(()=>{v?.length&&(N(H=>new Set([...H].filter(te=>!v.some(pe=>pe.id===te)))),Fe.current=null)},[v]),l.useEffect(()=>{const H=te=>{const pe=te.composedPath()[0]||te.target;if(!(pe.tagName==="INPUT"||pe.tagName==="TEXTAREA"||pe.isContentEditable)){if((te.key==="Backspace"||te.key==="Delete")&&w.size>0){te.preventDefault();const ce=new Set(w);oe(ce),N(new Set),ze(()=>{n(Re.current.filter(Ue=>!ce.has(Ue.id))),oe(new Set)},180);return}if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(te.key)&&w.size>0){te.preventDefault();const ce=te.shiftKey?20:1,Ue=te.key==="ArrowLeft"?-ce:te.key==="ArrowRight"?ce:0,De=te.key==="ArrowUp"?-ce:te.key==="ArrowDown"?ce:0;n(t.map(de=>w.has(de.id)?{...de,x:Math.max(0,de.x+Ue),y:Math.max(0,de.y+De)}:de));return}if(te.key==="Escape"){o?s(null):w.size>0&&N(new Set);return}}};return document.addEventListener("keydown",H),()=>document.removeEventListener("keydown",H)},[w,o,t,n,s]);const Pt=l.useCallback(H=>{if(H.button!==0||d||H.target.closest(`.${E.placement}`))return;H.preventDefault(),H.stopPropagation();const pe=window.scrollY,we=H.clientX,ce=H.clientY;if(o){Fe.current="place",a?.(!0);let Ue=!1,De=we,de=ce;const He=B=>{De=B.clientX,de=B.clientY;const x=Math.abs(De-we),j=Math.abs(de-ce);if((x>5||j>5)&&(Ue=!0),Ue){const I=Math.min(we,De),P=Math.min(ce,de),K=Math.abs(De-we),Y=Math.abs(de-ce);M({x:I,y:P,w:K,h:Y}),U({x:B.clientX+12,y:B.clientY+12,text:`${Math.round(K)} × ${Math.round(Y)}`})}},lt=B=>{window.removeEventListener("mousemove",He),window.removeEventListener("mouseup",lt),M(null),U(null),Fe.current=null,a?.(!1);const x=X[o];let j,I,P,K;Ue?(j=Math.min(we,De),I=Math.min(ce,de)+pe,P=Math.max(Fn,Math.abs(De-we)),K=Math.max(Fn,Math.abs(de-ce))):(P=x.width,K=x.height,j=we-P/2,I=ce+pe-K/2),j=Math.max(0,j),I=Math.max(0,I);const Y={id:ni(),type:o,x:j,y:I,width:P,height:K,scrollY:pe,timestamp:Date.now()},O=[...t,Y];n(O),N(new Set([Y.id])),s(null)};window.addEventListener("mousemove",He),window.addEventListener("mouseup",lt)}else{H.shiftKey||N(new Set),Fe.current="select";let Ue=!1;const De=He=>{const lt=Math.abs(He.clientX-we),B=Math.abs(He.clientY-ce);if((lt>4||B>4)&&(Ue=!0),Ue){const x=Math.min(we,He.clientX),j=Math.min(ce,He.clientY);Me({x,y:j,w:Math.abs(He.clientX-we),h:Math.abs(He.clientY-ce)})}},de=He=>{if(window.removeEventListener("mousemove",De),window.removeEventListener("mouseup",de),Fe.current=null,Ue){const lt=Math.min(we,He.clientX),B=Math.min(ce,He.clientY)+pe,x=Math.abs(He.clientX-we),j=Math.abs(He.clientY-ce),I=new Set(H.shiftKey?w:new Set);for(const P of t)P.y-pe,P.x+P.width>lt&&P.x<lt+x&&P.y+P.height>B&&P.y<B+j&&I.add(P.id);N(I)}Me(null)};window.addEventListener("mousemove",De),window.addEventListener("mouseup",de)}},[o,d,t,n,w]),Kt=l.useCallback((H,te)=>{if(H.button!==0)return;const pe=H.target;if(pe.closest(`.${E.handle}`)||pe.closest(`.${E.deleteButton}`))return;H.preventDefault(),H.stopPropagation();let we;H.shiftKey?(we=new Set(w),we.has(te)?we.delete(te):we.add(te)):w.has(te)?we=new Set(w):we=new Set([te]),N(we),(we.size!==w.size||[...we].some(Y=>!w.has(Y)))&&Ze.current?.(we,H.shiftKey);const Ue=H.clientX,De=H.clientY,de=new Map;for(const Y of t)we.has(Y.id)&&de.set(Y.id,{x:Y.x,y:Y.y});Fe.current="move",a?.(!0);let He=!1,lt=!1,B=t,x=0,j=0;const I=new Map;for(const Y of t)de.has(Y.id)&&I.set(Y.id,{w:Y.width,h:Y.height});const P=Y=>{const O=Y.clientX-Ue,_e=Y.clientY-De;if((Math.abs(O)>2||Math.abs(_e)>2)&&(He=!0),!He)return;if(Y.altKey&&!lt){lt=!0;const ae=[];for(const qe of t)de.has(qe.id)&&ae.push({...qe,id:ni(),timestamp:Date.now()});B=[...t,...ae]}let fe=1/0,ke=1/0,Qe=-1/0,Ve=-1/0;for(const[ae,qe]of de){const _t=I.get(ae);_t&&(fe=Math.min(fe,qe.x+O),ke=Math.min(ke,qe.y+_e),Qe=Math.max(Qe,qe.x+O+_t.w),Ve=Math.max(Ve,qe.y+_e+_t.h))}const Te={x:fe,y:ke,width:Qe-fe,height:Ve-ke},{dx:Be,dy:Ee,guides:Ke}=ti(Te,B,new Set(de.keys()),void 0,y);F(Ke);const et=O+Be,je=_e+Ee;x=et,j=je,n(B.map(ae=>{const qe=de.get(ae.id);return qe?{...ae,x:Math.max(0,qe.x+et),y:Math.max(0,qe.y+je)}:ae})),ht.current?.(et,je)},K=()=>{window.removeEventListener("mousemove",P),window.removeEventListener("mouseup",K),Fe.current=null,a?.(!1),F([]),kt.current?.(x,j,He)};window.addEventListener("mousemove",P),window.addEventListener("mouseup",K)},[w,t,n,a]),sn=l.useCallback((H,te,pe)=>{H.preventDefault(),H.stopPropagation();const we=t.find(I=>I.id===te);if(!we)return;N(new Set([te])),Fe.current="resize",a?.(!0);const ce=H.clientX,Ue=H.clientY,De=we.width,de=we.height,He=we.x,lt=we.y,B={left:pe.includes("w"),right:pe.includes("e"),top:pe.includes("n"),bottom:pe.includes("s")},x=I=>{const P=I.clientX-ce,K=I.clientY-Ue;let Y=De,O=de,_e=He,fe=lt;pe.includes("e")&&(Y=Math.max(Fn,De+P)),pe.includes("w")&&(Y=Math.max(Fn,De-P),_e=He+De-Y),pe.includes("s")&&(O=Math.max(Fn,de+K)),pe.includes("n")&&(O=Math.max(Fn,de-K),fe=lt+de-O);const ke={x:_e,y:fe,width:Y,height:O},{dx:Qe,dy:Ve,guides:Te}=ti(ke,Re.current,new Set([te]),B,y);F(Te),Qe!==0&&(B.right?Y+=Qe:B.left&&(_e+=Qe,Y-=Qe)),Ve!==0&&(B.bottom?O+=Ve:B.top&&(fe+=Ve,O-=Ve)),n(Re.current.map(Be=>Be.id===te?{...Be,x:_e,y:fe,width:Y,height:O}:Be)),U({x:I.clientX+12,y:I.clientY+12,text:`${Math.round(Y)} × ${Math.round(O)}`})},j=()=>{window.removeEventListener("mousemove",x),window.removeEventListener("mouseup",j),U(null),Fe.current=null,a?.(!1),F([])};window.addEventListener("mousemove",x),window.addEventListener("mouseup",j)},[t,n,a]),rn=l.useCallback(H=>{Fe.current=null,oe(te=>{const pe=new Set(te);return pe.add(H),pe}),N(te=>{const pe=new Set(te);return pe.delete(H),pe}),ze(()=>{n(Re.current.filter(te=>te.id!==H)),oe(te=>{const pe=new Set(te);return pe.delete(H),pe})},180)},[n]),Yt={hero:"Headline text",button:"Button label",badge:"Badge label",cta:"Call to action text",toast:"Notification message",modal:"Dialog title",card:"Card title",navigation:"Brand / nav items",tabs:"Tab labels",input:"Placeholder text",search:"Search placeholder",pricing:"Plan name or price",testimonial:"Quote text",alert:"Alert message",banner:"Banner text",tag:"Tag label",notification:"Notification message",stat:"Metric value",productCard:"Product name"},Jt=l.useCallback(H=>{const te=t.find(pe=>pe.id===H);te&&(Q.current=!!te.text,ne(H),ve(!1))},[t]),Rt=l.useCallback(()=>{me&&(ve(!0),ze(()=>{ne(null),ve(!1)},150))},[me]);l.useEffect(()=>{i&&me&&Rt()},[i]);const dt=l.useCallback(H=>{me&&(n(t.map(te=>te.id===me?{...te,text:H.trim()||void 0}:te)),Rt())},[me,t,n,Rt]),Et=typeof window<"u"?window.scrollY:0,ln=["nw","ne","se","sw"],Xt=D?"#f97316":"#3c82f7",Zt=[{dir:"n",cls:E.edgeN,arrow:e.jsx("svg",{width:"8",height:"6",viewBox:"0 0 8 6",fill:"none",children:e.jsx("path",{d:"M4 0.5L1 4.5h6z",fill:Xt})})},{dir:"e",cls:E.edgeE,arrow:e.jsx("svg",{width:"6",height:"8",viewBox:"0 0 6 8",fill:"none",children:e.jsx("path",{d:"M5.5 4L1.5 1v6z",fill:Xt})})},{dir:"s",cls:E.edgeS,arrow:e.jsx("svg",{width:"8",height:"6",viewBox:"0 0 8 6",fill:"none",children:e.jsx("path",{d:"M4 5.5L1 1.5h6z",fill:Xt})})},{dir:"w",cls:E.edgeW,arrow:e.jsx("svg",{width:"6",height:"8",viewBox:"0 0 6 8",fill:"none",children:e.jsx("path",{d:"M0.5 4L4.5 1v6z",fill:Xt})})}];return e.jsxs(e.Fragment,{children:[e.jsx("div",{ref:$e,className:`${E.overlay} ${r?"":E.light} ${o?E.placing:""} ${d?E.passthrough:""} ${i?E.overlayExiting:""} ${D?E.wireframe:""}${h?` ${h}`:""}`,"data-feedback-toolbar":!0,onMouseDown:Pt,children:t.map(H=>{const te=w.has(H.id),pe=Ht[H.type]?.label||H.type,we=H.y-Et;return e.jsxs("div",{"data-design-placement":H.id,className:`${E.placement} ${te?E.selected:""} ${V.has(H.id)||v?.includes(H)?E.exiting:""}`,style:{left:H.x,top:we,width:H.width,height:H.height,position:"fixed"},onMouseDown:ce=>Kt(ce,H.id),onDoubleClick:()=>Jt(H.id),children:[e.jsx("span",{className:E.placementLabel,children:pe}),e.jsx("span",{className:`${E.placementAnnotation} ${H.text?E.annotationVisible:""}`,children:(H.text&&ot.current.set(H.id,H.text),H.text||ot.current.get(H.id)||"")}),e.jsx("div",{className:E.placementContent,children:e.jsx($c,{type:H.type,width:H.width,height:H.height,text:H.text})}),e.jsx("div",{className:E.deleteButton,onMouseDown:ce=>ce.stopPropagation(),onClick:()=>rn(H.id),children:"✕"}),ln.map(ce=>e.jsx("div",{className:`${E.handle} ${E[`handle${ce.charAt(0).toUpperCase()}${ce.slice(1)}`]}`,onMouseDown:Ue=>sn(Ue,H.id,ce)},ce)),Zt.map(({dir:ce,cls:Ue,arrow:De})=>e.jsx("div",{className:`${E.edgeHandle} ${Ue}`,onMouseDown:de=>sn(de,H.id,ce),children:De},ce))]},H.id)})}),me&&(()=>{const H=t.find(lt=>lt.id===me);if(!H)return null;const te=H.y-Et,pe=H.x+H.width/2,we=te-8,ce=te+H.height+8,Ue=we>200,De=ce<window.innerHeight-100,de=Math.max(160,Math.min(window.innerWidth-160,pe));let He;return Ue?He={left:de,bottom:window.innerHeight-we}:De?He={left:de,top:ce}:He={left:de,top:Math.max(80,window.innerHeight/2-80)},e.jsx(tr,{element:Ht[H.type]?.label||H.type,placeholder:Yt[H.type]||"Label or content text",initialValue:H.text??"",submitLabel:Q.current?"Save":"Set",onSubmit:dt,onCancel:Rt,onDelete:Q.current?()=>{dt("")}:void 0,isExiting:z,lightMode:!r,style:He})})(),G&&e.jsx("div",{className:E.drawBox,style:{left:G.x,top:G.y,width:G.w,height:G.h},"data-feedback-toolbar":!0}),A&&e.jsx("div",{className:E.selectBox,style:{left:A.x,top:A.y,width:A.w,height:A.h},"data-feedback-toolbar":!0}),Ne&&e.jsx("div",{className:E.sizeIndicator,style:{left:Ne.x,top:Ne.y},"data-feedback-toolbar":!0,children:Ne.text}),Oe.map((H,te)=>e.jsx("div",{className:E.guideLine,style:H.axis==="x"?{position:"fixed",left:H.pos,top:0,width:1,bottom:0}:{position:"fixed",left:0,top:H.pos-Et,right:0,height:1},"data-feedback-toolbar":!0},`${H.axis}-${H.pos}-${te}`))]})}function Fi(t,{keepMounted:n=!1,onExited:o}={}){const[s,r]=l.useState(n||t),i=l.useRef(null),a=l.useRef(o);return t&&!s&&r(!0),l.useLayoutEffect(()=>{a.current=o},[o]),l.useLayoutEffect(()=>{const h=i.current;if(!h||h.dataset.panelOpen==="true"===t)return;getComputedStyle(h).opacity,h.dataset.panelPresent="true",h.dataset.panelOpen=String(t);let d=!1;const y=h.getAnimations?.()??[];return Promise.allSettled(y.map(p=>p.finished)).then(()=>{d||t||(delete h.dataset.panelPresent,n||r(!1),a.current?.())}),()=>{d=!0}},[t,s,n]),{ref:i,mounted:s}}function Ic(t){if(!t)return"";const n=t.scrollTop>2,o=t.scrollTop+t.clientHeight<t.scrollHeight-2;return`${n?E.fadeTop:""} ${o?E.fadeBottom:""}`}var u="currentColor",$="0.5";function Nc({type:t}){switch(t){case"navigation":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1",y:"4",width:"18",height:"8",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"2.5",y:"7",width:"3",height:"1.5",rx:".5",fill:u,opacity:".4"}),e.jsx("rect",{x:"7",y:"7",width:"2.5",height:"1.5",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"11",y:"7",width:"2.5",height:"1.5",rx:".5",fill:u,opacity:".25"})]});case"header":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1",y:"2",width:"18",height:"12",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"3",y:"5.5",width:"8",height:"2",rx:".5",fill:u,opacity:".35"}),e.jsx("rect",{x:"3",y:"9",width:"12",height:"1",rx:".5",fill:u,opacity:".15"})]});case"hero":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1",y:"1",width:"18",height:"14",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"5",y:"5",width:"10",height:"1.5",rx:".5",fill:u,opacity:".35"}),e.jsx("rect",{x:"7",y:"8",width:"6",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"7.5",y:"10.5",width:"5",height:"2.5",rx:"1",stroke:u,strokeWidth:$})]});case"section":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1",y:"1",width:"18",height:"14",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"3",y:"4",width:"6",height:"1",rx:".5",fill:u,opacity:".3"}),e.jsx("rect",{x:"3",y:"6.5",width:"14",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"3",y:"9",width:"10",height:"1",rx:".5",fill:u,opacity:".15"})]});case"sidebar":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1",y:"1",width:"7",height:"14",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"2.5",y:"4",width:"4",height:"1",rx:".5",fill:u,opacity:".3"}),e.jsx("rect",{x:"2.5",y:"6.5",width:"3.5",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"2.5",y:"9",width:"4",height:"1",rx:".5",fill:u,opacity:".15"})]});case"footer":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1",y:"7",width:"18",height:"8",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"3",y:"9.5",width:"4",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"9",y:"9.5",width:"4",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"15",y:"9.5",width:"3",height:"1",rx:".5",fill:u,opacity:".2"})]});case"modal":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"3",y:"2",width:"14",height:"12",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"5",y:"4.5",width:"7",height:"1",rx:".5",fill:u,opacity:".3"}),e.jsx("rect",{x:"5",y:"7",width:"10",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"11",y:"11",width:"5",height:"2",rx:".75",stroke:u,strokeWidth:$})]});case"divider":return e.jsx("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:e.jsx("line",{x1:"2",y1:"8",x2:"18",y2:"8",stroke:u,strokeWidth:"0.5",opacity:".3"})});case"card":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"1",width:"16",height:"14",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"2",y:"1",width:"16",height:"5.5",rx:"1",fill:u,opacity:".04"}),e.jsx("rect",{x:"4",y:"8.5",width:"8",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"4",y:"11",width:"11",height:"1",rx:".5",fill:u,opacity:".12"})]});case"text":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"4",width:"14",height:"1.5",rx:".5",fill:u,opacity:".3"}),e.jsx("rect",{x:"2",y:"7",width:"11",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"2",y:"9.5",width:"13",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"2",y:"12",width:"8",height:"1",rx:".5",fill:u,opacity:".12"})]});case"image":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"2",width:"16",height:"12",rx:"1",stroke:u,strokeWidth:$}),e.jsx("line",{x1:"2",y1:"2",x2:"18",y2:"14",stroke:u,strokeWidth:".3",opacity:".25"}),e.jsx("line",{x1:"18",y1:"2",x2:"2",y2:"14",stroke:u,strokeWidth:".3",opacity:".25"})]});case"video":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"2",width:"16",height:"12",rx:"1",stroke:u,strokeWidth:$}),e.jsx("path",{d:"M8.5 5.5v5l4.5-2.5z",stroke:u,strokeWidth:$,fill:u,opacity:".15"})]});case"table":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1",y:"2",width:"18",height:"12",rx:"1",stroke:u,strokeWidth:$}),e.jsx("line",{x1:"1",y1:"5.5",x2:"19",y2:"5.5",stroke:u,strokeWidth:".3",opacity:".25"}),e.jsx("line",{x1:"1",y1:"9",x2:"19",y2:"9",stroke:u,strokeWidth:".3",opacity:".25"}),e.jsx("line",{x1:"7",y1:"2",x2:"7",y2:"14",stroke:u,strokeWidth:".3",opacity:".25"}),e.jsx("line",{x1:"13",y1:"2",x2:"13",y2:"14",stroke:u,strokeWidth:".3",opacity:".25"})]});case"grid":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1.5",y:"2",width:"7",height:"5.5",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"11.5",y:"2",width:"7",height:"5.5",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"1.5",y:"9.5",width:"7",height:"5.5",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"11.5",y:"9.5",width:"7",height:"5.5",rx:"1",stroke:u,strokeWidth:$})]});case"list":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("circle",{cx:"3.5",cy:"4.5",r:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"6.5",y:"4",width:"10",height:"1",rx:".5",fill:u,opacity:".2"}),e.jsx("circle",{cx:"3.5",cy:"8",r:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"6.5",y:"7.5",width:"8",height:"1",rx:".5",fill:u,opacity:".2"}),e.jsx("circle",{cx:"3.5",cy:"11.5",r:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"6.5",y:"11",width:"11",height:"1",rx:".5",fill:u,opacity:".2"})]});case"chart":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"3",y:"9",width:"2.5",height:"4",rx:".5",fill:u,opacity:".2"}),e.jsx("rect",{x:"7",y:"6",width:"2.5",height:"7",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"11",y:"3",width:"2.5",height:"10",rx:".5",fill:u,opacity:".3"}),e.jsx("rect",{x:"15",y:"5",width:"2.5",height:"8",rx:".5",fill:u,opacity:".2"})]});case"accordion":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1.5",y:"2",width:"17",height:"4",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"3",y:"3.5",width:"6",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"1.5",y:"7.5",width:"17",height:"3",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"1.5",y:"12",width:"17",height:"3",rx:"1",stroke:u,strokeWidth:$})]});case"carousel":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"3",y:"2",width:"14",height:"10",rx:"1",stroke:u,strokeWidth:$}),e.jsx("path",{d:"M1.5 7L3 8.5 1.5 10",stroke:u,strokeWidth:$,opacity:".35"}),e.jsx("path",{d:"M18.5 7L17 8.5 18.5 10",stroke:u,strokeWidth:$,opacity:".35"}),e.jsx("circle",{cx:"8.5",cy:"14",r:".6",fill:u,opacity:".35"}),e.jsx("circle",{cx:"10",cy:"14",r:".6",fill:u,opacity:".15"}),e.jsx("circle",{cx:"11.5",cy:"14",r:".6",fill:u,opacity:".15"})]});case"button":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"3",y:"5",width:"14",height:"6",rx:"2",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"6.5",y:"7.5",width:"7",height:"1",rx:".5",fill:u,opacity:".25"})]});case"input":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"4",width:"5.5",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"2",y:"6.5",width:"16",height:"5.5",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"3.5",y:"8.5",width:"7",height:"1",rx:".5",fill:u,opacity:".12"})]});case"search":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"4.5",width:"16",height:"7",rx:"3.5",stroke:u,strokeWidth:$}),e.jsx("circle",{cx:"6",cy:"8",r:"2",stroke:u,strokeWidth:$,opacity:".3"}),e.jsx("line",{x1:"7.5",y1:"9.5",x2:"9",y2:"11",stroke:u,strokeWidth:$,opacity:".3"}),e.jsx("rect",{x:"9.5",y:"7.5",width:"6",height:"1",rx:".5",fill:u,opacity:".12"})]});case"form":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"1.5",width:"5.5",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"2",y:"3.5",width:"16",height:"3",rx:".75",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"2",y:"8",width:"7",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"2",y:"10",width:"16",height:"3",rx:".75",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"12",y:"14",width:"6",height:"2",rx:".75",stroke:u,strokeWidth:$})]});case"tabs":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1",y:"5",width:"18",height:"10",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"1",y:"2",width:"6",height:"3.5",rx:".75",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"2.5",y:"3.25",width:"3",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"7",y:"2",width:"6",height:"3.5",rx:".75",stroke:u,strokeWidth:$})]});case"dropdown":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"2",width:"16",height:"4",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"3.5",y:"3.5",width:"7",height:"1",rx:".5",fill:u,opacity:".2"}),e.jsx("path",{d:"M15 3.5l1.5 1.5L18 3.5",stroke:u,strokeWidth:$,opacity:".3"}),e.jsx("rect",{x:"2",y:"7",width:"16",height:"7",rx:"1",stroke:u,strokeWidth:$,strokeDasharray:"2 1",opacity:".3"})]});case"toggle":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"4",y:"5",width:"12",height:"6",rx:"3",stroke:u,strokeWidth:$}),e.jsx("circle",{cx:"13",cy:"8",r:"2",fill:u,opacity:".3"})]});case"avatar":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("circle",{cx:"10",cy:"8",r:"6",stroke:u,strokeWidth:$}),e.jsx("circle",{cx:"10",cy:"6.5",r:"2",stroke:u,strokeWidth:$}),e.jsx("path",{d:"M6.5 13c0-2 1.5-3.5 3.5-3.5s3.5 1.5 3.5 3.5",stroke:u,strokeWidth:$})]});case"badge":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"3",y:"5",width:"14",height:"6",rx:"3",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"6",y:"7.5",width:"8",height:"1",rx:".5",fill:u,opacity:".25"})]});case"breadcrumb":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1.5",y:"7",width:"3.5",height:"1",rx:".5",fill:u,opacity:".3"}),e.jsx("path",{d:"M6.5 7l1 1-1 1",stroke:u,strokeWidth:$,opacity:".2"}),e.jsx("rect",{x:"9",y:"7",width:"3.5",height:"1",rx:".5",fill:u,opacity:".2"}),e.jsx("path",{d:"M14 7l1 1-1 1",stroke:u,strokeWidth:$,opacity:".2"}),e.jsx("rect",{x:"16.5",y:"7",width:"2",height:"1",rx:".5",fill:u,opacity:".15"})]});case"pagination":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"5.5",width:"3.5",height:"5",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"6.5",y:"5.5",width:"3.5",height:"5",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"11",y:"5.5",width:"3.5",height:"5",rx:"1",fill:u,opacity:".15",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"15.5",y:"5.5",width:"3.5",height:"5",rx:"1",stroke:u,strokeWidth:$})]});case"progress":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"7",width:"16",height:"2",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"2",y:"7",width:"10",height:"2",rx:"1",fill:u,opacity:".2"})]});case"toast":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"4",width:"16",height:"8",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("circle",{cx:"5",cy:"8",r:"1.5",stroke:u,strokeWidth:$,opacity:".3"}),e.jsx("rect",{x:"8",y:"6.5",width:"7",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"8",y:"9",width:"5",height:"1",rx:".5",fill:u,opacity:".12"})]});case"tooltip":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"3",y:"3",width:"14",height:"7",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"5.5",y:"5.5",width:"9",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("path",{d:"M9 10l1 2.5 1-2.5",stroke:u,strokeWidth:$})]});case"pricing":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"1",width:"16",height:"14",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"6",y:"3",width:"8",height:"1.5",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"7",y:"5.5",width:"6",height:"2",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"5",y:"9",width:"10",height:"1",rx:".5",fill:u,opacity:".1"}),e.jsx("rect",{x:"5",y:"11",width:"10",height:"1",rx:".5",fill:u,opacity:".1"}),e.jsx("rect",{x:"6",y:"13",width:"8",height:"1.5",rx:".5",fill:u,opacity:".2"})]});case"testimonial":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"1",width:"16",height:"14",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("text",{x:"4",y:"5.5",fontSize:"4",fill:u,opacity:".2",fontFamily:"serif",children:"“"}),e.jsx("rect",{x:"4",y:"7",width:"12",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"4",y:"9",width:"9",height:"1",rx:".5",fill:u,opacity:".12"}),e.jsx("circle",{cx:"5.5",cy:"12.5",r:"1.5",stroke:u,strokeWidth:$,opacity:".25"}),e.jsx("rect",{x:"8",y:"12",width:"5",height:"1",rx:".5",fill:u,opacity:".15"})]});case"cta":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1",y:"2",width:"18",height:"12",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"5",y:"4.5",width:"10",height:"1.5",rx:".5",fill:u,opacity:".3"}),e.jsx("rect",{x:"6",y:"7.5",width:"8",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"7",y:"10",width:"6",height:"2.5",rx:"1",stroke:u,strokeWidth:$})]});case"alert":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"4",width:"16",height:"8",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("circle",{cx:"6",cy:"8",r:"2",stroke:u,strokeWidth:$,opacity:".3"}),e.jsx("line",{x1:"6",y1:"7",x2:"6",y2:"8.5",stroke:u,strokeWidth:"0.6",opacity:".5"}),e.jsx("circle",{cx:"6",cy:"9.3",r:".3",fill:u,opacity:".5"}),e.jsx("rect",{x:"9.5",y:"7",width:"6",height:"1",rx:".5",fill:u,opacity:".2"})]});case"banner":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1",y:"5",width:"18",height:"6",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"4",y:"7.5",width:"8",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"14",y:"7",width:"3.5",height:"2",rx:".75",stroke:u,strokeWidth:$})]});case"stat":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"3",y:"2",width:"14",height:"12",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"6",y:"4.5",width:"8",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"5",y:"7",width:"10",height:"2.5",rx:".5",fill:u,opacity:".3"}),e.jsx("rect",{x:"7",y:"11",width:"6",height:"1",rx:".5",fill:u,opacity:".12"})]});case"stepper":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("circle",{cx:"4",cy:"8",r:"2",fill:u,opacity:".2",stroke:u,strokeWidth:$}),e.jsx("line",{x1:"6",y1:"8",x2:"8",y2:"8",stroke:u,strokeWidth:".4",opacity:".3"}),e.jsx("circle",{cx:"10",cy:"8",r:"2",stroke:u,strokeWidth:$}),e.jsx("line",{x1:"12",y1:"8",x2:"14",y2:"8",stroke:u,strokeWidth:".4",opacity:".3"}),e.jsx("circle",{cx:"16",cy:"8",r:"2",stroke:u,strokeWidth:$})]});case"tag":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"3",y:"5",width:"14",height:"6",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"5.5",y:"7.5",width:"6",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("line",{x1:"14",y1:"6.5",x2:"15.5",y2:"9.5",stroke:u,strokeWidth:$,opacity:".2"}),e.jsx("line",{x1:"15.5",y1:"6.5",x2:"14",y2:"9.5",stroke:u,strokeWidth:$,opacity:".2"})]});case"rating":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("path",{d:"M4 5.5l1 2 2.2.3-1.6 1.5.4 2.2L4 10.3l-2 1.2.4-2.2L.8 7.8 3 7.5z",fill:u,opacity:".25"}),e.jsx("path",{d:"M10 5.5l1 2 2.2.3-1.6 1.5.4 2.2L10 10.3l-2 1.2.4-2.2L6.8 7.8 9 7.5z",fill:u,opacity:".25"}),e.jsx("path",{d:"M16 5.5l1 2 2.2.3-1.6 1.5.4 2.2L16 10.3l-2 1.2.4-2.2-1.6-1.5 2.2-.3z",stroke:u,strokeWidth:$,opacity:".25"})]});case"map":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"2",width:"16",height:"12",rx:"1",stroke:u,strokeWidth:$}),e.jsx("line",{x1:"2",y1:"6",x2:"18",y2:"10",stroke:u,strokeWidth:".3",opacity:".15"}),e.jsx("line",{x1:"7",y1:"2",x2:"11",y2:"14",stroke:u,strokeWidth:".3",opacity:".15"}),e.jsx("path",{d:"M10 5c-1.7 0-3 1.3-3 3 0 2.5 3 5 3 5s3-2.5 3-5c0-1.7-1.3-3-3-3z",fill:u,opacity:".15",stroke:u,strokeWidth:$})]});case"timeline":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("line",{x1:"5",y1:"2",x2:"5",y2:"14",stroke:u,strokeWidth:".4",opacity:".25"}),e.jsx("circle",{cx:"5",cy:"4",r:"1.5",fill:u,opacity:".2",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"8",y:"3",width:"8",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("circle",{cx:"5",cy:"8.5",r:"1.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"8",y:"7.5",width:"6",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("circle",{cx:"5",cy:"13",r:"1.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"8",y:"12",width:"7",height:"1",rx:".5",fill:u,opacity:".15"})]});case"fileUpload":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"3",y:"2",width:"14",height:"12",rx:"1.5",stroke:u,strokeWidth:$,strokeDasharray:"2 1"}),e.jsx("path",{d:"M10 10V5.5m0 0L7.5 8m2.5-2.5L12.5 8",stroke:u,strokeWidth:$,opacity:".3"}),e.jsx("rect",{x:"7",y:"11.5",width:"6",height:"1",rx:".5",fill:u,opacity:".15"})]});case"codeBlock":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"2",width:"16",height:"12",rx:"1",stroke:u,strokeWidth:$}),e.jsx("circle",{cx:"4",cy:"4",r:".6",fill:u,opacity:".3"}),e.jsx("circle",{cx:"5.5",cy:"4",r:".6",fill:u,opacity:".3"}),e.jsx("circle",{cx:"7",cy:"4",r:".6",fill:u,opacity:".3"}),e.jsx("rect",{x:"4",y:"7",width:"7",height:"1",rx:".5",fill:u,opacity:".2"}),e.jsx("rect",{x:"6",y:"9",width:"5",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"4",y:"11",width:"8",height:"1",rx:".5",fill:u,opacity:".12"})]});case"calendar":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"3",width:"16",height:"12",rx:"1",stroke:u,strokeWidth:$}),e.jsx("line",{x1:"2",y1:"6.5",x2:"18",y2:"6.5",stroke:u,strokeWidth:".4",opacity:".25"}),e.jsx("rect",{x:"5",y:"4",width:"1",height:"1.5",rx:".3",fill:u,opacity:".2"}),e.jsx("rect",{x:"14",y:"4",width:"1",height:"1.5",rx:".3",fill:u,opacity:".2"}),e.jsx("circle",{cx:"7",cy:"9",r:".6",fill:u,opacity:".2"}),e.jsx("circle",{cx:"10",cy:"9",r:".6",fill:u,opacity:".2"}),e.jsx("circle",{cx:"13",cy:"9",r:".6",fill:u,opacity:".3"}),e.jsx("circle",{cx:"7",cy:"12",r:".6",fill:u,opacity:".2"}),e.jsx("circle",{cx:"10",cy:"12",r:".6",fill:u,opacity:".2"})]});case"notification":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"3",width:"16",height:"10",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("circle",{cx:"5.5",cy:"8",r:"2",stroke:u,strokeWidth:$,opacity:".25"}),e.jsx("rect",{x:"9",y:"6",width:"6",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"9",y:"8.5",width:"4.5",height:"1",rx:".5",fill:u,opacity:".12"}),e.jsx("circle",{cx:"16.5",cy:"4.5",r:"1.5",fill:u,opacity:".25"})]});case"productCard":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"3",y:"1",width:"14",height:"14",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"3",y:"1",width:"14",height:"6",rx:"1",fill:u,opacity:".04"}),e.jsx("rect",{x:"5",y:"8.5",width:"7",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"5",y:"10.5",width:"4",height:"1.5",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"12",y:"12",width:"4",height:"2",rx:".75",stroke:u,strokeWidth:$})]});case"profile":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("circle",{cx:"10",cy:"5",r:"3",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"5",y:"10",width:"10",height:"1.5",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"7",y:"12.5",width:"6",height:"1",rx:".5",fill:u,opacity:".12"})]});case"drawer":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"9",y:"1",width:"10",height:"14",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"10.5",y:"4",width:"5",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"10.5",y:"6.5",width:"7",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"10.5",y:"9",width:"6",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"1",y:"1",width:"7",height:"14",rx:"1",stroke:u,strokeWidth:$,opacity:".15"})]});case"popover":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"3",y:"2",width:"14",height:"9",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"5",y:"4.5",width:"8",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"5",y:"7",width:"6",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("path",{d:"M9 11l1 2.5 1-2.5",stroke:u,strokeWidth:$})]});case"logo":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"3",width:"10",height:"10",rx:"2",stroke:u,strokeWidth:$}),e.jsx("path",{d:"M5 9.5l2-4 2 4",stroke:u,strokeWidth:$,opacity:".3"}),e.jsx("rect",{x:"14",y:"6",width:"4",height:"1",rx:".5",fill:u,opacity:".2"}),e.jsx("rect",{x:"14",y:"8.5",width:"3",height:"1",rx:".5",fill:u,opacity:".12"})]});case"faq":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("text",{x:"2.5",y:"5.5",fontSize:"4",fill:u,opacity:".3",fontWeight:"bold",children:"?"}),e.jsx("rect",{x:"7",y:"3",width:"10",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"7",y:"5.5",width:"8",height:"1",rx:".5",fill:u,opacity:".12"}),e.jsx("text",{x:"2.5",y:"11.5",fontSize:"4",fill:u,opacity:".3",fontWeight:"bold",children:"?"}),e.jsx("rect",{x:"7",y:"9",width:"9",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"7",y:"11.5",width:"7",height:"1",rx:".5",fill:u,opacity:".12"})]});case"gallery":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1.5",y:"1.5",width:"5",height:"5",rx:".75",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"7.5",y:"1.5",width:"5",height:"5",rx:".75",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"13.5",y:"1.5",width:"5",height:"5",rx:".75",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"1.5",y:"9.5",width:"5",height:"5",rx:".75",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"7.5",y:"9.5",width:"5",height:"5",rx:".75",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"13.5",y:"9.5",width:"5",height:"5",rx:".75",stroke:u,strokeWidth:$})]});case"checkbox":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"5",y:"4",width:"8",height:"8",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("path",{d:"M7.5 8l1.5 1.5 3-3",stroke:u,strokeWidth:$,opacity:".35"})]});case"radio":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("circle",{cx:"10",cy:"8",r:"4",stroke:u,strokeWidth:$}),e.jsx("circle",{cx:"10",cy:"8",r:"2",fill:u,opacity:".3"})]});case"slider":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"7.5",width:"16",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"2",y:"7.5",width:"10",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("circle",{cx:"12",cy:"8",r:"2.5",stroke:u,strokeWidth:$})]});case"datePicker":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"1",width:"16",height:"5",rx:"1",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"3.5",y:"3",width:"5",height:"1",rx:".5",fill:u,opacity:".2"}),e.jsx("rect",{x:"14",y:"2.5",width:"2.5",height:"2",rx:".5",fill:u,opacity:".12"}),e.jsx("rect",{x:"2",y:"7",width:"16",height:"8",rx:"1",stroke:u,strokeWidth:$,strokeDasharray:"2 1",opacity:".3"}),e.jsx("circle",{cx:"6",cy:"10",r:".6",fill:u,opacity:".2"}),e.jsx("circle",{cx:"10",cy:"10",r:".6",fill:u,opacity:".3"}),e.jsx("circle",{cx:"14",cy:"10",r:".6",fill:u,opacity:".2"}),e.jsx("circle",{cx:"6",cy:"13",r:".6",fill:u,opacity:".2"}),e.jsx("circle",{cx:"10",cy:"13",r:".6",fill:u,opacity:".2"})]});case"skeleton":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"2",width:"16",height:"3",rx:"1",fill:u,opacity:".08"}),e.jsx("rect",{x:"2",y:"7",width:"10",height:"2",rx:".75",fill:u,opacity:".08"}),e.jsx("rect",{x:"2",y:"11",width:"13",height:"2",rx:".75",fill:u,opacity:".08"})]});case"chip":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"1.5",y:"5",width:"10",height:"6",rx:"3",fill:u,opacity:".08",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"4",y:"7.5",width:"4",height:"1",rx:".5",fill:u,opacity:".25"}),e.jsx("line",{x1:"9.5",y1:"6.5",x2:"10.5",y2:"9.5",stroke:u,strokeWidth:$,opacity:".2"}),e.jsx("line",{x1:"10.5",y1:"6.5",x2:"9.5",y2:"9.5",stroke:u,strokeWidth:$,opacity:".2"}),e.jsx("rect",{x:"13",y:"5",width:"5.5",height:"6",rx:"3",stroke:u,strokeWidth:$,opacity:".25"})]});case"icon":return e.jsx("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:e.jsx("path",{d:"M10 3l1.5 3 3.5.5-2.5 2.5.5 3.5L10 11l-3 1.5.5-3.5L5 6.5l3.5-.5z",stroke:u,strokeWidth:$,opacity:".3"})});case"spinner":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("circle",{cx:"10",cy:"8",r:"5",stroke:u,strokeWidth:$,opacity:".12"}),e.jsx("path",{d:"M10 3a5 5 0 0 1 5 5",stroke:u,strokeWidth:$,opacity:".35",strokeLinecap:"round"})]});case"feature":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"2",width:"5",height:"5",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("path",{d:"M4.5 3.5v3m-1.5-1.5h3",stroke:u,strokeWidth:$,opacity:".25"}),e.jsx("rect",{x:"9",y:"2.5",width:"8",height:"1.5",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"9",y:"5.5",width:"6",height:"1",rx:".5",fill:u,opacity:".12"}),e.jsx("rect",{x:"2",y:"10",width:"5",height:"5",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"9",y:"10.5",width:"7",height:"1.5",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"9",y:"13.5",width:"5",height:"1",rx:".5",fill:u,opacity:".12"})]});case"team":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("circle",{cx:"5",cy:"5",r:"2.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"2.5",y:"9",width:"5",height:"1",rx:".5",fill:u,opacity:".2"}),e.jsx("circle",{cx:"15",cy:"5",r:"2.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"12.5",y:"9",width:"5",height:"1",rx:".5",fill:u,opacity:".2"}),e.jsx("circle",{cx:"10",cy:"5",r:"2.5",stroke:u,strokeWidth:$,opacity:".5"}),e.jsx("rect",{x:"7.5",y:"9",width:"5",height:"1",rx:".5",fill:u,opacity:".15"}),e.jsx("rect",{x:"4",y:"12",width:"12",height:"1",rx:".5",fill:u,opacity:".1"})]});case"login":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"3",y:"1",width:"14",height:"14",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"6",y:"3",width:"8",height:"1.5",rx:".5",fill:u,opacity:".25"}),e.jsx("rect",{x:"5",y:"5.5",width:"10",height:"3",rx:".75",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"5",y:"9.5",width:"10",height:"3",rx:".75",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"6.5",y:"13.5",width:"7",height:"2",rx:".75",fill:u,opacity:".2"})]});case"contact":return e.jsxs("svg",{viewBox:"0 0 20 16",width:"20",height:"16",fill:"none",children:[e.jsx("rect",{x:"2",y:"1",width:"16",height:"14",rx:"1.5",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"4",y:"3",width:"5",height:"1",rx:".5",fill:u,opacity:".2"}),e.jsx("rect",{x:"4",y:"5",width:"12",height:"2.5",rx:".75",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"4",y:"8.5",width:"12",height:"4",rx:".75",stroke:u,strokeWidth:$}),e.jsx("rect",{x:"11",y:"13.5",width:"5",height:"1.5",rx:".5",fill:u,opacity:".2"})]});default:return null}}function Lc({activeType:t,onSelect:n,onDragStart:o,scrollRef:s,fadeClass:r,blankCanvas:i}){return e.jsx("div",{ref:s,className:`${E.placeScroll} ${r||""}`,children:Oi.map(a=>e.jsxs("div",{className:E.paletteSection,children:[e.jsx("div",{className:E.paletteSectionTitle,children:a.section}),a.items.map(h=>e.jsxs("button",{type:"button","aria-pressed":t===h.type,className:`${E.paletteItem} ${t===h.type?E.active:""} ${i?E.wireframe:""}`,onClick:()=>n(h.type),onMouseDown:d=>{d.button===0&&o(h.type,d)},children:[e.jsx("span",{className:E.paletteItemIcon,"aria-hidden":"true",children:e.jsx(Nc,{type:h.type})}),e.jsx("span",{className:E.paletteItemLabel,children:h.label})]},h.type))]},a.section))})}function Tc({value:t,suffix:n}){const[o,s]=l.useState(null),[r,i]=l.useState(n),[a,h]=l.useState("up"),d=l.useRef(t),y=l.useRef(n),p=l.useRef(),f=o!==null&&r!==n;return l.useEffect(()=>{if(t!==d.current){if(t===0){d.current=t,y.current=n,s(null);return}h(t>d.current?"up":"down"),s(d.current),i(y.current),d.current=t,y.current=n,clearTimeout(p.current),p.current=ze(()=>s(null),250)}else y.current=n},[t,n]),o===null?e.jsxs(e.Fragment,{children:[t,n?` ${n}`:""]}):f?e.jsxs("span",{className:E.rollingWrap,children:[e.jsxs("span",{style:{visibility:"hidden"},children:[t," ",n]}),e.jsxs("span",{className:`${E.rollingNum} ${a==="up"?E.exitUp:E.exitDown}`,children:[o," ",r]},`o${o}-${t}`),e.jsxs("span",{className:`${E.rollingNum} ${a==="up"?E.enterUp:E.enterDown}`,children:[t," ",n]},`n${t}`)]}):e.jsxs(e.Fragment,{children:[e.jsxs("span",{className:E.rollingWrap,children:[e.jsx("span",{style:{visibility:"hidden"},children:t}),e.jsx("span",{className:`${E.rollingNum} ${a==="up"?E.exitUp:E.exitDown}`,children:o},`o${o}-${t}`),e.jsx("span",{className:`${E.rollingNum} ${a==="up"?E.enterUp:E.enterDown}`,children:t},`n${t}`)]}),n?` ${n}`:""]})}function Dc({activeType:t,onSelect:n,isDarkMode:o,sectionCount:s,onDetectSections:r,visible:i,onExited:a,placementCount:h,onClearPlacements:d,onDragStart:y,blankCanvas:p,onBlankCanvasChange:f,wireframePurpose:b,onWireframePurposeChange:R,Tooltip:v}){const{ref:D,mounted:w}=Fi(i,{onExited:a}),[N,G]=l.useState(!1),[M,A]=l.useState(!0),Me=l.useRef(0),Ne=l.useRef(""),U=l.useRef(null),[Oe,F]=l.useState(""),me=h>0||s>0,ne=h+s;return ne>0&&(Me.current=ne,Ne.current=p?ne===1?"Component":"Components":ne===1?"Change":"Changes"),l.useEffect(()=>{if(me)N?A(!1):(A(!0),G(!0),es(()=>{es(()=>{A(!1)})}));else{A(!0);const z=ze(()=>G(!1),300);return()=>clearTimeout(z)}},[me]),l.useEffect(()=>{if(!i)return;const z=U.current;if(!z)return;const ve=()=>F(Ic(z));z.addEventListener("scroll",ve,{passive:!0});const Q=new ResizeObserver(ve);return Q.observe(z),()=>{z.removeEventListener("scroll",ve),Q.disconnect()}},[i]),w?e.jsxs("div",{className:`${E.palette} ${o?"":E.light}`,ref:z=>{D.current=z,z?.toggleAttribute("inert",!i)},"aria-hidden":!i,"data-feedback-toolbar":!0,"data-agentation-palette":!0,onClick:z=>z.stopPropagation(),onMouseDown:z=>z.stopPropagation(),children:[e.jsxs("div",{className:E.paletteHeader,children:[e.jsx("div",{className:E.paletteHeaderTitle,children:"Layout Mode"}),e.jsxs("div",{className:E.paletteHeaderDesc,children:["Rearrange and resize existing elements, add new components, and explore layout ideas. Agent results may vary."," ",e.jsx("a",{href:"https://agentation.com/features#layout-mode",target:"_blank",rel:"noopener noreferrer",children:"Learn more."})]})]}),e.jsxs("button",{type:"button","aria-pressed":p,className:`${E.canvasToggle} ${p?E.active:""}`,onClick:()=>f(!p),children:[e.jsx("span",{className:E.canvasToggleIcon,"aria-hidden":"true",children:e.jsxs("svg",{viewBox:"0 0 14 14",width:"14",height:"14",fill:"none",children:[e.jsx("rect",{x:"1",y:"1",width:"12",height:"12",rx:"2",stroke:"currentColor",strokeWidth:"1"}),e.jsx("circle",{cx:"4.5",cy:"4.5",r:"0.8",fill:"currentColor",opacity:".6"}),e.jsx("circle",{cx:"7",cy:"4.5",r:"0.8",fill:"currentColor",opacity:".6"}),e.jsx("circle",{cx:"9.5",cy:"4.5",r:"0.8",fill:"currentColor",opacity:".6"}),e.jsx("circle",{cx:"4.5",cy:"7",r:"0.8",fill:"currentColor",opacity:".6"}),e.jsx("circle",{cx:"7",cy:"7",r:"0.8",fill:"currentColor",opacity:".6"}),e.jsx("circle",{cx:"9.5",cy:"7",r:"0.8",fill:"currentColor",opacity:".6"}),e.jsx("circle",{cx:"4.5",cy:"9.5",r:"0.8",fill:"currentColor",opacity:".6"}),e.jsx("circle",{cx:"7",cy:"9.5",r:"0.8",fill:"currentColor",opacity:".6"}),e.jsx("circle",{cx:"9.5",cy:"9.5",r:"0.8",fill:"currentColor",opacity:".6"})]})}),e.jsx("span",{className:E.canvasToggleLabel,children:"Wireframe New Page"})]}),e.jsx("div",{className:`${E.wireframePurposeWrap} ${p?"":E.collapsed}`,"aria-hidden":!p,ref:z=>{z?.toggleAttribute("inert",!p)},children:e.jsx("div",{className:E.wireframePurposeInner,children:e.jsx("textarea",{className:E.wireframePurposeInput,placeholder:"Describe this page to provide additional context for your agent.",value:b,onChange:z=>R(z.target.value),rows:2})})}),e.jsx(Lc,{activeType:t,onSelect:n,onDragStart:y,scrollRef:U,fadeClass:Oe,blankCanvas:p}),N&&e.jsx("div",{className:`${E.paletteFooterWrap} ${M?E.footerHidden:""}`,children:e.jsx("div",{className:E.paletteFooterInner,children:e.jsx("div",{className:E.paletteFooterInnerContent,children:e.jsxs("div",{className:E.paletteFooter,children:[e.jsx("span",{className:E.paletteFooterCount,children:e.jsx(Tc,{value:Me.current,suffix:Ne.current})}),e.jsx("button",{className:E.paletteFooterClear,onClick:d,children:"Clear"})]})})})})]}):null}var Bc=new Set(["nav","header","main","section","article","footer","aside"]),Xs={banner:"Header",navigation:"Navigation",main:"Main Content",contentinfo:"Footer",complementary:"Sidebar",region:"Section"},oi={nav:"Navigation",header:"Header",main:"Main Content",section:"Section",article:"Article",footer:"Footer",aside:"Sidebar"},Pc=new Set(["script","style","noscript","link","meta"]),Ac=40;function Wi(t){let n=t;for(;n&&n!==document.body&&n!==document.documentElement;){const o=window.getComputedStyle(n).position;if(o==="fixed"||o==="sticky")return!0;n=n.parentElement}return!1}function Rn(t){const n=t.tagName.toLowerCase();if(["nav","header","footer","main"].includes(n)&&document.querySelectorAll(n).length===1)return n;if(t.id)return`#${CSS.escape(t.id)}`;if(t.className&&typeof t.className=="string"){const r=t.className.split(/\s+/).filter(i=>i.length>0).find(i=>i.length>2&&!/^[a-zA-Z0-9]{6,}$/.test(i)&&!/^[a-z]{1,2}$/.test(i));if(r){const i=`${n}.${CSS.escape(r)}`;if(document.querySelectorAll(i).length===1)return i}}const o=t.parentElement;if(o){const r=Array.from(o.children).indexOf(t)+1;return`${o===document.body?"body":Rn(o)} > ${n}:nth-child(${r})`}return n}function ts(t){const n=t.tagName.toLowerCase(),o=t.getAttribute("aria-label");if(o)return o;const s=t.getAttribute("role");if(s&&Xs[s])return Xs[s];if(oi[n])return oi[n];const r=t.querySelector("h1, h2, h3, h4, h5, h6");if(r){const a=r.textContent?.trim();if(a&&a.length<=50)return a;if(a)return a.slice(0,47)+"..."}const{name:i}=zn(t);return i.charAt(0).toUpperCase()+i.slice(1)}function zi(t){const n=t.className;return typeof n!="string"||!n?null:n.split(/\s+/).map(s=>s.replace(/[_][a-zA-Z0-9]{5,}.*$/,"")).find(s=>s.length>2&&!/^[a-z]{1,2}$/.test(s))||null}function Hi(t){const n=t.textContent?.trim();if(!n)return null;const o=n.replace(/\s+/g," ");return o.length<=30?o:o.slice(0,30)+"…"}function Oc(){const t=document.querySelector("main")||document.body,n=Array.from(t.children);let o=n;t!==document.body&&n.length<3&&(o=Array.from(document.body.children));const s=[];return o.forEach((r,i)=>{if(!(r instanceof HTMLElement))return;const a=r.tagName.toLowerCase();if(Pc.has(a)||r.hasAttribute("data-feedback-toolbar")||r.closest("[data-feedback-toolbar]"))return;const h=window.getComputedStyle(r);if(h.display==="none"||h.visibility==="hidden")return;const d=r.getBoundingClientRect();if(d.height<Ac)return;const y=Bc.has(a),p=r.getAttribute("role")&&Xs[r.getAttribute("role")],f=a==="div"&&d.height>=60;if(!y&&!p&&!f)return;const b=window.scrollY,R=Wi(r),v={x:d.x,y:R?d.y:d.y+b,width:d.width,height:d.height};s.push({id:`rs-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,label:ts(r),tagName:a,selector:Rn(r),role:r.getAttribute("role"),className:zi(r),textSnippet:Hi(r),originalRect:v,currentRect:{...v},originalIndex:i,isFixed:R})}),s}function Fc(t){const n=window.scrollY,o=t.getBoundingClientRect(),s=Wi(t),r={x:o.x,y:s?o.y:o.y+n,width:o.width,height:o.height},i=t.parentElement;let a=0;return i&&(a=Array.from(i.children).indexOf(t)),{id:`rs-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,label:ts(t),tagName:t.tagName.toLowerCase(),selector:Rn(t),role:t.getAttribute("role"),className:zi(t),textSnippet:Hi(t),originalRect:r,currentRect:{...r},originalIndex:a,isFixed:s}}var si={bg:"rgba(59, 130, 246, 0.08)",border:"rgba(59, 130, 246, 0.5)",pill:"#3b82f6"},ri=["nw","n","ne","e","se","s","sw","w"],Yo=24,ii=16,Xo=5;function li(t,n,o,s){let r=1/0,i=1/0;const a=t.x,h=t.x+t.width,d=t.x+t.width/2,y=t.y,p=t.y+t.height,f=t.y+t.height/2,b=[];for(const U of n)o.has(U.id)||b.push(U.currentRect);s&&b.push(...s);for(const U of b){const Oe=U.x,F=U.x+U.width,me=U.x+U.width/2,ne=U.y,z=U.y+U.height,ve=U.y+U.height/2;for(const Q of[a,h,d])for(const V of[Oe,F,me]){const oe=V-Q;Math.abs(oe)<Xo&&Math.abs(oe)<Math.abs(r)&&(r=oe)}for(const Q of[y,p,f])for(const V of[ne,z,ve]){const oe=V-Q;Math.abs(oe)<Xo&&Math.abs(oe)<Math.abs(i)&&(i=oe)}}const R=Math.abs(r)<Xo?r:0,v=Math.abs(i)<Xo?i:0,D=[],w=new Set,N=a+R,G=h+R,M=d+R,A=y+v,Me=p+v,Ne=f+v;for(const U of b){const Oe=U.x,F=U.x+U.width,me=U.x+U.width/2,ne=U.y,z=U.y+U.height,ve=U.y+U.height/2;for(const Q of[Oe,me,F])for(const V of[N,M,G])if(Math.abs(V-Q)<.5){const oe=`x:${Math.round(Q)}`;w.has(oe)||(w.add(oe),D.push({axis:"x",pos:Q}))}for(const Q of[ne,ve,z])for(const V of[A,Ne,Me])if(Math.abs(V-Q)<.5){const oe=`y:${Math.round(Q)}`;w.has(oe)||(w.add(oe),D.push({axis:"y",pos:Q}))}}return{dx:R,dy:v,guides:D}}var Wc=new Set(["script","style","noscript","link","meta","br","hr"]);function ai(t){let n=t;for(;n&&n!==document.body&&n!==document.documentElement;){if(n.closest("[data-feedback-toolbar]"))return null;if(Wc.has(n.tagName.toLowerCase())){n=n.parentElement;continue}const o=n.getBoundingClientRect();if(o.width>=ii&&o.height>=ii)return n;n=n.parentElement}return null}function zc({rearrangeState:t,onChange:n,isDarkMode:o,exiting:s,className:r,blankCanvas:i,extraSnapRects:a,onSelectionChange:h,deselectSignal:d,onDragMove:y,onDragEnd:p,clearing:f}){const{sections:b}=t,R=l.useRef(t);R.current=t;const[v,D]=l.useState(new Set);l.useEffect(()=>{f&&D(new Set)},[f]);const w=l.useRef(d);l.useEffect(()=>{d!==w.current&&(w.current=d,D(new Set))},[d]);const[N,G]=l.useState(null),[M,A]=l.useState(!1),Me=l.useRef(!1),Ne=l.useCallback(x=>{const j=b.find(I=>I.id===x);j&&(Me.current=!!j.note,G(x),A(!1))},[b]),U=l.useCallback(()=>{N&&(A(!0),ze(()=>{G(null),A(!1)},150))},[N]),Oe=l.useCallback(x=>{N&&(n({...t,sections:b.map(j=>j.id===N?{...j,note:x.trim()||void 0}:j)}),U())},[N,b,t,n,U]);l.useEffect(()=>{s&&N&&U()},[s]);const[F,me]=l.useState(new Set),ne=l.useRef(new Map),[z,ve]=l.useState(null),[Q,V]=l.useState(null),[oe,ot]=l.useState([]),[$e,Fe]=l.useState(0),Re=l.useRef(null),Ze=l.useRef(new Set),ht=l.useRef(new Map),[kt,xe]=l.useState(new Map),[Pt,Kt]=l.useState(new Map),sn=l.useRef(new Set),rn=l.useRef(new Map),Yt=l.useRef(h);Yt.current=h;const Jt=l.useRef(y);Jt.current=y;const Rt=l.useRef(p);Rt.current=p,l.useEffect(()=>{i&&D(new Set)},[i]);const[dt,Et]=l.useState(()=>!t.sections.some(x=>{const j=x.originalRect,I=x.currentRect;return Math.abs(j.x-I.x)>1||Math.abs(j.y-I.y)>1||Math.abs(j.width-I.width)>1||Math.abs(j.height-I.height)>1}));l.useEffect(()=>{if(!dt){const x=ze(()=>Et(!0),380);return()=>clearTimeout(x)}},[]);const ln=l.useRef(new Set);l.useEffect(()=>{ln.current=new Set(b.map(x=>x.selector))},[b]),l.useEffect(()=>{const x=()=>Fe(window.scrollY);return x(),window.addEventListener("scroll",x,{passive:!0}),window.addEventListener("resize",x,{passive:!0}),()=>{window.removeEventListener("scroll",x),window.removeEventListener("resize",x)}},[]),l.useEffect(()=>{const x=j=>{if(Re.current){ve(null);return}const I=document.elementFromPoint(j.clientX,j.clientY);if(!I){ve(null);return}if(I.closest("[data-feedback-toolbar]")){ve(null);return}if(I.closest("[data-design-placement]")){ve(null);return}if(I.closest("[data-annotation-popup]")){ve(null);return}const P=ai(I);if(!P){ve(null);return}for(const Y of ln.current)try{const O=document.querySelector(Y);if(O&&(O===P||P.contains(O))){ve(null);return}}catch{}const K=P.getBoundingClientRect();ve({x:K.x,y:K.y,w:K.width,h:K.height})};return document.addEventListener("mousemove",x,{passive:!0}),()=>document.removeEventListener("mousemove",x)},[b]),l.useEffect(()=>{const x=document.body.style.userSelect;return document.body.style.webkitUserSelect="none",document.body.style.userSelect="none",()=>{document.body.style.webkitUserSelect=x,document.body.style.userSelect=x}},[]),l.useEffect(()=>{const x=j=>{if(Re.current||j.button!==0)return;const I=j.composedPath()[0]??j.target;if(!I||I.closest("[data-feedback-toolbar]")||I.closest("[data-design-placement]")||I.closest("[data-annotation-popup]"))return;const P=ai(I);let K=!1;if(P)for(const O of ln.current)try{const _e=document.querySelector(O);if(_e&&(_e===P||P.contains(_e))){K=!0;break}}catch{}const Y=!!(j.shiftKey||j.metaKey||j.ctrlKey);if(P&&!K){j.preventDefault(),j.stopPropagation();const O=Fc(P),_e=[...b,O],fe=[...t.originalOrder,O.id];n({...t,sections:_e,originalOrder:fe});const ke=new Set([O.id]);D(ke),Yt.current?.(ke,Y),ve(null);const Qe=j.clientX,Ve=j.clientY,Te={x:O.currentRect.x,y:O.currentRect.y};O.originalRect;let Be=!1,Ee=0,Ke=0;Re.current="move";const et=ae=>{const qe=ae.clientX-Qe,_t=ae.clientY-Ve;if(!Be&&(Math.abs(qe)>2||Math.abs(_t)>2)&&(Be=!0),!Be)return;const bt={x:Te.x+qe,y:Te.y+_t,width:O.currentRect.width,height:O.currentRect.height},J=li(bt,_e,new Set([O.id]),a);ot(J.guides);const jt=qe+J.dx,St=_t+J.dy;Ee=jt,Ke=St;const Ct=B().querySelector(`[data-rearrange-section="${O.id}"]`);Ct&&(Ct.style.transform=`translate(${jt}px, ${St}px)`),xe(new Map([[O.id,{x:Te.x+jt,y:Te.y+St,width:O.currentRect.width,height:O.currentRect.height}]])),Jt.current?.(jt,St)},je=()=>{window.removeEventListener("mousemove",et),window.removeEventListener("mouseup",je),Re.current=null,ot([]),xe(new Map);const ae=B().querySelector(`[data-rearrange-section="${O.id}"]`);ae&&(ae.style.transform=""),Be&&n({...t,sections:_e.map(qe=>qe.id===O.id?{...qe,currentRect:{...qe.currentRect,x:Math.max(0,Te.x+Ee),y:Math.max(0,Te.y+Ke)}}:qe),originalOrder:fe}),Rt.current?.(Ee,Ke,Be)};window.addEventListener("mousemove",et),window.addEventListener("mouseup",je)}else if(K&&P){j.preventDefault();for(const O of b)try{const _e=document.querySelector(O.selector);if(_e&&_e===P){const fe=new Set([O.id]);D(fe),Yt.current?.(fe,Y);return}}catch{}Y||(D(new Set),Yt.current?.(new Set,!1))}else Y||(D(new Set),Yt.current?.(new Set,!1))};return document.addEventListener("mousedown",x,!0),()=>document.removeEventListener("mousedown",x,!0)},[b,t,n]),l.useEffect(()=>{const x=j=>{const I=j.composedPath()[0]||j.target;if(!(I.tagName==="INPUT"||I.tagName==="TEXTAREA"||I.isContentEditable)){if((j.key==="Backspace"||j.key==="Delete")&&v.size>0){j.preventDefault();const P=new Set(v);me(K=>{const Y=new Set(K);for(const O of P)Y.add(O);return Y}),D(new Set),ze(()=>{const K=R.current;n({...K,sections:K.sections.filter(Y=>!P.has(Y.id)),originalOrder:K.originalOrder.filter(Y=>!P.has(Y))}),me(Y=>{const O=new Set(Y);for(const _e of P)O.delete(_e);return O})},180);return}if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(j.key)&&v.size>0){j.preventDefault();const P=j.shiftKey?20:1,K=j.key==="ArrowLeft"?-P:j.key==="ArrowRight"?P:0,Y=j.key==="ArrowUp"?-P:j.key==="ArrowDown"?P:0;n({...t,sections:b.map(O=>v.has(O.id)?{...O,currentRect:{...O.currentRect,x:Math.max(0,O.currentRect.x+K),y:Math.max(0,O.currentRect.y+Y)}}:O)});return}j.key==="Escape"&&v.size>0&&D(new Set)}};return document.addEventListener("keydown",x),()=>document.removeEventListener("keydown",x)},[v,b,t,n]);const Xt=l.useCallback((x,j)=>{if(x.button!==0)return;const I=x.target;if(I.closest(`.${E.handle}`)||I.closest(`.${E.deleteButton}`))return;x.preventDefault(),x.stopPropagation();let P;x.shiftKey||x.metaKey||x.ctrlKey?(P=new Set(v),P.has(j)?P.delete(j):P.add(j)):v.has(j)?P=new Set(v):P=new Set([j]),D(P),(P.size!==v.size||[...P].some(Ee=>!v.has(Ee)))&&Yt.current?.(P,!!(x.shiftKey||x.metaKey||x.ctrlKey));const Y=x.clientX,O=x.clientY,_e=new Map;for(const Ee of b)P.has(Ee.id)&&_e.set(Ee.id,{x:Ee.currentRect.x,y:Ee.currentRect.y});Re.current="move";let fe=!1,ke=0,Qe=0;const Ve=new Map;for(const Ee of b)if(P.has(Ee.id)){const Ke=B().querySelector(`[data-rearrange-section="${Ee.id}"]`);Ve.set(Ee.id,{outlineEl:Ke,curW:Ee.currentRect.width,curH:Ee.currentRect.height})}const Te=Ee=>{const Ke=Ee.clientX-Y,et=Ee.clientY-O;if(Ke===0&&et===0)return;fe=!0;let je=1/0,ae=1/0,qe=-1/0,_t=-1/0;for(const[Ct,{curW:hn,curH:en}]of Ve){const At=_e.get(Ct);if(!At)continue;const It=At.x+Ke,Xn=At.y+et;je=Math.min(je,It),ae=Math.min(ae,Xn),qe=Math.max(qe,It+hn),_t=Math.max(_t,Xn+en)}const bt=li({x:je,y:ae,width:qe-je,height:_t-ae},b,P,a),J=Ke+bt.dx,jt=et+bt.dy;ke=J,Qe=jt,ot(bt.guides);for(const[,{outlineEl:Ct}]of Ve)Ct&&(Ct.style.transform=`translate(${J}px, ${jt}px)`);const St=new Map;for(const[Ct,{curW:hn,curH:en}]of Ve){const At=_e.get(Ct);if(At){const It={x:Math.max(0,At.x+J),y:Math.max(0,At.y+jt),width:hn,height:en};St.set(Ct,It)}}xe(St),Jt.current?.(J,jt)},Be=Ee=>{window.removeEventListener("mousemove",Te),window.removeEventListener("mouseup",Be),Re.current=null,ot([]),xe(new Map);for(const[,{outlineEl:Ke}]of Ve)Ke&&(Ke.style.transform="");if(fe){const Ke=Ee.clientX-Y,et=Ee.clientY-O;if(Math.abs(Ke)<5&&Math.abs(et)<5)n({...t,sections:b.map(je=>{const ae=_e.get(je.id);return ae?{...je,currentRect:{...je.currentRect,x:ae.x,y:ae.y}}:je})});else{n({...t,sections:b.map(je=>{const ae=_e.get(je.id);return ae?{...je,currentRect:{...je.currentRect,x:Math.max(0,ae.x+ke),y:Math.max(0,ae.y+Qe)}}:je})}),Rt.current?.(ke,Qe,!0);return}}Rt.current?.(0,0,!1)};window.addEventListener("mousemove",Te),window.addEventListener("mouseup",Be)},[v,b,t,n]),Zt=l.useCallback((x,j,I)=>{x.preventDefault(),x.stopPropagation();const P=b.find(Te=>Te.id===j);if(!P)return;D(new Set([j])),Re.current="resize";const K=x.clientX,Y=x.clientY,O={...P.currentRect};P.originalRect;const _e=O.width/O.height;let fe={...O};const ke=B().querySelector(`[data-rearrange-section="${j}"]`),Qe=Te=>{const Be=Te.clientX-K,Ee=Te.clientY-Y;let Ke=O.x,et=O.y,je=O.width,ae=O.height;if(I.includes("e")&&(je=Math.max(Yo,O.width+Be)),I.includes("w")&&(je=Math.max(Yo,O.width-Be),Ke=O.x+O.width-je),I.includes("s")&&(ae=Math.max(Yo,O.height+Ee)),I.includes("n")&&(ae=Math.max(Yo,O.height-Ee),et=O.y+O.height-ae),Te.shiftKey)if(I.length===2){const _t=Math.abs(je-O.width),bt=Math.abs(ae-O.height);_t>bt?ae=je/_e:je=ae*_e,I.includes("w")&&(Ke=O.x+O.width-je),I.includes("n")&&(et=O.y+O.height-ae)}else I==="e"||I==="w"?ae=je/_e:je=ae*_e,I==="w"&&(Ke=O.x+O.width-je),I==="n"&&(et=O.y+O.height-ae);fe={x:Ke,y:et,width:je,height:ae},ke&&(ke.style.left=`${Ke}px`,ke.style.top=`${et-$e}px`,ke.style.width=`${je}px`,ke.style.height=`${ae}px`),V({x:Te.clientX+12,y:Te.clientY+12,text:`${Math.round(je)} × ${Math.round(ae)}`}),xe(new Map([[j,fe]]))},Ve=()=>{window.removeEventListener("mousemove",Qe),window.removeEventListener("mouseup",Ve),V(null),Re.current=null,xe(new Map),n({...t,sections:b.map(Te=>Te.id===j?{...Te,currentRect:fe}:Te)})};window.addEventListener("mousemove",Qe),window.addEventListener("mouseup",Ve)},[b,t,n,$e]),H=l.useCallback(x=>{me(j=>{const I=new Set(j);return I.add(x),I}),D(j=>{const I=new Set(j);return I.delete(x),I}),ze(()=>{const j=R.current;n({...j,sections:j.sections.filter(I=>I.id!==x),originalOrder:j.originalOrder.filter(I=>I!==x)}),me(I=>{const P=new Set(I);return P.delete(x),P})},180)},[n]),te=x=>{const j=x.originalRect,I=x.currentRect;return Math.abs(j.x-I.x)>1||Math.abs(j.y-I.y)>1||Math.abs(j.width-I.width)>1||Math.abs(j.height-I.height)>1},pe=x=>{const j=x.originalRect,I=x.currentRect;return Math.abs(j.x-I.x)>1||Math.abs(j.y-I.y)>1},we=x=>{const j=x.originalRect,I=x.currentRect;return Math.abs(j.width-I.width)>1||Math.abs(j.height-I.height)>1};for(const x of b)ht.current.has(x.id)||(pe(x)?ht.current.set(x.id,"move"):we(x)&&ht.current.set(x.id,"resize"));for(const x of ht.current.keys())b.some(j=>j.id===x)||ht.current.delete(x);const ce=b.filter(x=>{try{if(F.has(x.id)||v.has(x.id))return!0;const j=document.querySelector(x.selector);if(!j)return!1;const I=j.getBoundingClientRect(),P=x.originalRect;return Math.abs(I.width-P.width)+Math.abs(I.height-P.height)<200}catch{return!1}}),Ue=ce.filter(x=>te(x)),De=ce.filter(x=>!te(x)),de=new Set(Ue.map(x=>x.id));for(const x of Ze.current)de.has(x)||Ze.current.delete(x);const He=[...de].sort().join(",");for(const x of Ue)rn.current.set(x.id,{currentRect:x.currentRect,originalRect:x.originalRect,isFixed:x.isFixed});l.useEffect(()=>{const x=sn.current;sn.current=de;const j=new Map;for(const I of x)if(!de.has(I)){if(!b.some(K=>K.id===I))continue;const P=rn.current.get(I);P&&(j.set(I,{orig:P.originalRect,target:P.currentRect,isFixed:P.isFixed}),rn.current.delete(I))}if(j.size>0){Kt(P=>{const K=new Map(P);for(const[Y,O]of j)K.set(Y,O);return K});const I=ze(()=>{Kt(P=>{const K=new Map(P);for(const Y of j.keys())K.delete(Y);return K})},250);return()=>clearTimeout(I)}},[He,b]);const lt=l.useRef(null),B=()=>lt.current?.getRootNode()??document;return e.jsxs(e.Fragment,{children:[e.jsxs("div",{ref:lt,className:`${E.rearrangeOverlay} ${o?"":E.light} ${s?E.overlayExiting:""}${r?` ${r}`:""}`,"data-feedback-toolbar":!0,children:[z&&e.jsx("div",{className:E.hoverHighlight,style:{left:z.x,top:z.y,width:z.w,height:z.h}}),De.map(x=>{const j=x.currentRect,I=x.isFixed?j.y:j.y-$e,P=si,K=v.has(x.id);return e.jsxs("div",{"data-rearrange-section":x.id,className:`${E.sectionOutline} ${K?E.selected:""} ${f||s||F.has(x.id)?E.exiting:""}`,style:{left:j.x,top:I,width:j.width,height:j.height,borderColor:P.border,backgroundColor:P.bg,...dt?{}:{opacity:0,animation:"none",transition:"none"}},onMouseDown:Y=>Xt(Y,x.id),onDoubleClick:()=>Ne(x.id),children:[e.jsx("span",{className:E.sectionLabel,style:{backgroundColor:P.pill},children:x.label}),e.jsx("span",{className:`${E.sectionAnnotation} ${x.note?E.annotationVisible:""}`,children:(x.note&&ne.current.set(x.id,x.note),x.note||ne.current.get(x.id)||"")}),e.jsxs("span",{className:E.sectionDimensions,children:[Math.round(j.width)," × ",Math.round(j.height)]}),e.jsx("div",{className:E.deleteButton,onMouseDown:Y=>Y.stopPropagation(),onClick:()=>H(x.id),children:"✕"}),ri.map(Y=>e.jsx("div",{className:`${E.handle} ${E[`handle${Y.charAt(0).toUpperCase()}${Y.slice(1)}`]}`,onMouseDown:O=>Zt(O,x.id,Y)},Y))]},x.id)}),Ue.map(x=>{const j=x.currentRect,I=x.isFixed?j.y:j.y-$e,P=v.has(x.id),K=pe(x),Y=we(x);if(i&&!P)return null;const _e=!Ze.current.has(x.id);return _e&&Ze.current.add(x.id),e.jsxs("div",{"data-rearrange-section":x.id,className:`${E.ghostOutline} ${P?E.selected:""} ${f||s||F.has(x.id)?E.exiting:""}`,style:{left:j.x,top:I,width:j.width,height:j.height,...dt?{}:{opacity:0,animation:"none",transition:"none"},..._e?{}:{animation:"none"}},onMouseDown:fe=>Xt(fe,x.id),onDoubleClick:()=>Ne(x.id),children:[e.jsx("span",{className:E.sectionLabel,style:{backgroundColor:si.pill},children:x.label}),e.jsx("span",{className:`${E.sectionAnnotation} ${x.note?E.annotationVisible:""}`,children:(x.note&&ne.current.set(x.id,x.note),x.note||ne.current.get(x.id)||"")}),e.jsxs("span",{className:E.sectionDimensions,children:[Math.round(j.width)," × ",Math.round(j.height)]}),e.jsx("div",{className:E.deleteButton,onMouseDown:fe=>fe.stopPropagation(),onClick:()=>H(x.id),children:"✕"}),ri.map(fe=>e.jsx("div",{className:`${E.handle} ${E[`handle${fe.charAt(0).toUpperCase()}${fe.slice(1)}`]}`,onMouseDown:ke=>Zt(ke,x.id,fe)},fe)),e.jsx("span",{className:E.ghostBadge,children:(()=>{const fe=ht.current.get(x.id);if(K&&Y){const[ke,Qe]=fe==="resize"?["Resize","Move"]:["Move","Resize"];return e.jsxs(e.Fragment,{children:["Suggested ",ke," ",e.jsxs("span",{className:E.ghostBadgeExtra,children:["& ",Qe]})]})}return`Suggested ${Y?"Resize":"Move"}`})()})]},x.id)})]}),!i&&(()=>{const x=[];for(const j of Ue){const I=kt.get(j.id);x.push({id:j.id,orig:j.originalRect,target:I||j.currentRect,isFixed:j.isFixed,isSelected:v.has(j.id),isExiting:F.has(j.id)})}for(const[j,I]of kt)if(!x.some(P=>P.id===j)){const P=b.find(K=>K.id===j);P&&x.push({id:j,orig:P.originalRect,target:I,isFixed:P.isFixed,isSelected:v.has(j)})}for(const[j,I]of Pt)x.some(P=>P.id===j)||x.push({id:j,orig:I.orig,target:I.target,isFixed:I.isFixed,isSelected:!1,isExiting:!0});return x.length===0?null:e.jsxs("svg",{className:`${E.connectorSvg} ${f||s?E.connectorExiting:""}`,children:[x.map(({id:j,orig:I,target:P,isFixed:K,isSelected:Y,isExiting:O})=>{const _e=I.x+I.width/2,fe=(K?I.y:I.y-$e)+I.height/2,ke=P.x+P.width/2,Qe=(K?P.y:P.y-$e)+P.height/2,Ve=ke-_e,Te=Qe-fe,Be=Math.sqrt(Ve*Ve+Te*Te);if(Be<2)return null;const Ee=Math.min(1,Be/40),Ke=Math.min(Be*.3,60),et=Be>0?-Te/Be:0,je=Be>0?Ve/Be:0,ae=(_e+ke)/2+et*Ke,qe=(fe+Qe)/2+je*Ke,_t=kt.has(j),bt=_t||Y?1:.4,J=_t||Y?1:.5;return e.jsxs("g",{className:O?E.connectorExiting:"",children:[e.jsx("path",{className:E.connectorLine,d:`M ${_e} ${fe} Q ${ae} ${qe} ${ke} ${Qe}`,fill:"none",stroke:"rgba(59, 130, 246, 0.45)",strokeWidth:"1.5",opacity:bt*Ee}),e.jsx("circle",{className:E.connectorDot,cx:_e,cy:fe,r:4*Ee,fill:"rgba(59, 130, 246, 0.8)",stroke:"#fff",strokeWidth:"1.5",opacity:J*Ee,filter:"url(#connDotShadow)"}),e.jsx("circle",{className:E.connectorDot,cx:ke,cy:Qe,r:4*Ee,fill:"rgba(59, 130, 246, 0.8)",stroke:"#fff",strokeWidth:"1.5",opacity:J*Ee,filter:"url(#connDotShadow)"})]},`conn-${j}`)}),e.jsx("defs",{children:e.jsx("filter",{id:"connDotShadow",x:"-50%",y:"-50%",width:"200%",height:"200%",children:e.jsx("feDropShadow",{dx:"0",dy:"0.5",stdDeviation:"1",floodOpacity:"0.15"})})})]})})(),N&&(()=>{const x=b.find(Qe=>Qe.id===N);if(!x)return null;const j=x.currentRect,I=x.isFixed?j.y:j.y-$e,P=j.x+j.width/2,K=I-8,Y=I+j.height+8,O=K>200,_e=Y<window.innerHeight-100,fe=Math.max(160,Math.min(window.innerWidth-160,P));let ke;return O?ke={left:fe,bottom:window.innerHeight-K}:_e?ke={left:fe,top:Y}:ke={left:fe,top:Math.max(80,window.innerHeight/2-80)},e.jsx(tr,{element:x.label,placeholder:"Add a note about this section",initialValue:x.note??"",submitLabel:Me.current?"Save":"Set",onSubmit:Oe,onCancel:U,onDelete:Me.current?()=>{Oe("")}:void 0,isExiting:M,lightMode:!o,style:ke})})(),Q&&e.jsx("div",{className:E.sizeIndicator,style:{left:Q.x,top:Q.y},"data-feedback-toolbar":!0,children:Q.text}),oe.map((x,j)=>e.jsx("div",{className:E.guideLine,style:x.axis==="x"?{position:"fixed",left:x.pos,top:0,width:1,height:"100vh"}:{position:"fixed",left:0,top:x.pos-$e,width:"100vw",height:1}},`${x.axis}-${x.pos}-${j}`))]})}var Us=new Set(["script","style","noscript","link","meta","br","hr"]);function Hc(){const t=document.querySelector("main")||document.body,n=[],o=Array.from(t.children),s=t!==document.body&&o.length<3?Array.from(document.body.children):o;for(const r of s){if(!(r instanceof HTMLElement)||Us.has(r.tagName.toLowerCase())||r.hasAttribute("data-feedback-toolbar"))continue;const i=window.getComputedStyle(r);if(i.display==="none"||i.visibility==="hidden")continue;const a=r.getBoundingClientRect();if(!(a.height<10||a.width<10)){n.push({label:ts(r),selector:Rn(r),top:a.top,bottom:a.bottom,left:a.left,right:a.right,area:a.width*a.height});for(const h of Array.from(r.children)){if(!(h instanceof HTMLElement)||Us.has(h.tagName.toLowerCase())||h.hasAttribute("data-feedback-toolbar"))continue;const d=window.getComputedStyle(h);if(d.display==="none"||d.visibility==="hidden")continue;const y=h.getBoundingClientRect();y.height<10||y.width<10||n.push({label:ts(h),selector:Rn(h),top:y.top,bottom:y.bottom,left:y.left,right:y.right,area:y.width*y.height})}}}return n}function Yc(t){const n=window.scrollY;return t.map(({label:o,selector:s,rect:r})=>{const i=r.y-n;return{label:o,selector:s,top:i,bottom:i+r.height,left:r.x,right:r.x+r.width,area:r.width*r.height}})}function Xc(t){const n=window.scrollY,o=t.y-n,s=t.x;return{top:o,bottom:o+t.height,left:s,right:s+t.width,area:t.width*t.height}}function Qs(t,n){const o=n?Yc(n):Hc(),s=Xc(t);let r=null,i=null,a=null,h=null,d=null;for(const v of o){if(Math.abs(v.left-s.left)<2&&Math.abs(v.top-s.top)<2&&Math.abs(v.right-v.left-t.width)<2&&Math.abs(v.bottom-v.top-t.height)<2)continue;v.left<=s.left+2&&v.right>=s.right-2&&v.top<=s.top+2&&v.bottom>=s.bottom-2&&v.area>s.area*1.5&&(!d||v.area<d._area)&&(d={label:v.label,selector:v.selector,_area:v.area});const D=s.right>v.left+5&&s.left<v.right-5,w=s.bottom>v.top+5&&s.top<v.bottom-5;if(D&&v.bottom<=s.top+5){const N=Math.round(s.top-v.bottom);(!r||N<r._dist)&&(r={label:v.label,selector:v.selector,gap:Math.max(0,N),_dist:N})}if(D&&v.top>=s.bottom-5){const N=Math.round(v.top-s.bottom);(!i||N<i._dist)&&(i={label:v.label,selector:v.selector,gap:Math.max(0,N),_dist:N})}if(w&&v.right<=s.left+5){const N=Math.round(s.left-v.right);(!a||N<a._dist)&&(a={label:v.label,selector:v.selector,gap:Math.max(0,N),_dist:N})}if(w&&v.left>=s.right-5){const N=Math.round(v.left-s.right);(!h||N<h._dist)&&(h={label:v.label,selector:v.selector,gap:Math.max(0,N),_dist:N})}}const y=window.innerWidth,p=window.innerHeight,f=Qc(t,y),b=v=>v?{label:v.label,selector:v.selector,gap:v.gap}:null,R=Uc(s,t,y,p,d?{label:d.label,selector:d.selector,_area:d._area}:null,o);return{above:b(r),below:b(i),left:b(a),right:b(h),alignment:f,containedIn:d?{label:d.label,selector:d.selector}:null,outOfBounds:R}}function Uc(t,n,o,s,r,i){const a={};let h=!1;const d=[];if(t.left<-2&&d.push("left"),t.right>o+2&&d.push("right"),t.top<-2&&d.push("top"),t.bottom>s+2&&d.push("bottom"),d.length>0&&(a.viewport=d,h=!0),r){const y=i.find(p=>p.label===r.label&&p.selector===r.selector&&Math.abs(p.area-r._area)<10);if(y){const p=[];t.left<y.left-2&&p.push("left"),t.right>y.right+2&&p.push("right"),t.top<y.top-2&&p.push("top"),t.bottom>y.bottom+2&&p.push("bottom"),p.length>0&&(a.container={label:r.label,edges:p},h=!0)}}return h?a:null}function Qc(t,n){if(t.width/n>.85)return"full-width";const s=t.x+t.width/2,r=n/2,i=s-r,a=n*.08;return Math.abs(i)<a?"center":i<0?"left":"right"}function Yi(t){switch(t){case"full-width":return"full-width";case"center":return"centered";case"left":return"left-aligned";case"right":return"right-aligned"}}function Xi(t,n={}){const o=[];t.above&&o.push(`Below \`${t.above.label}\`${t.above.gap>0?` (${t.above.gap}px gap)`:""}`),t.below&&o.push(`Above \`${t.below.label}\`${t.below.gap>0?` (${t.below.gap}px gap)`:""}`),n.includeLeftRight&&(t.left&&o.push(`Right of \`${t.left.label}\`${t.left.gap>0?` (${t.left.gap}px gap)`:""}`),t.right&&o.push(`Left of \`${t.right.label}\`${t.right.gap>0?` (${t.right.gap}px gap)`:""}`));const s=Yi(t.alignment);return t.containedIn?o.push(`${s.charAt(0).toUpperCase()+s.slice(1)} in \`${t.containedIn.label}\``):o.push(`${s.charAt(0).toUpperCase()+s.slice(1)} in page`),n.includePixelRef&&n.pixelRef&&o.push(`Pixel ref: \`${n.pixelRef}\``),t.outOfBounds&&(t.outOfBounds.viewport&&o.push(`**Outside viewport** (${t.outOfBounds.viewport.join(", ")} edge${t.outOfBounds.viewport.length>1?"s":""})`),t.outOfBounds.container&&o.push(`**Outside \`${t.outOfBounds.container.label}\`** (${t.outOfBounds.container.edges.join(", ")} edge${t.outOfBounds.container.edges.length>1?"s":""})`)),o}function qc(t,n,o){const s=[];t.above&&s.push(`below \`${t.above.label}\``),t.below&&s.push(`above \`${t.below.label}\``),t.left&&s.push(`right of \`${t.left.label}\``),t.right&&s.push(`left of \`${t.right.label}\``),t.containedIn&&s.push(`inside \`${t.containedIn.label}\``),s.push(Yi(t.alignment)),t.outOfBounds?.viewport&&s.push(`**outside viewport** (${t.outOfBounds.viewport.join(", ")})`),t.outOfBounds?.container&&s.push(`**outside \`${t.outOfBounds.container.label}\`** (${t.outOfBounds.container.edges.join(", ")})`);const r=o?`, ${Math.round(o.width)}×${Math.round(o.height)}px`:"";return`at (${Math.round(n.x)}, ${Math.round(n.y)})${r}: ${s.join(", ")}`}var ci=15;function di(t){if(t.length<2)return[];const n=[],o=new Set;for(let s=0;s<t.length;s++){if(o.has(s))continue;const r=[s];for(let i=s+1;i<t.length;i++)o.has(i)||Math.abs(t[s].rect.y-t[i].rect.y)<ci&&r.push(i);if(r.length>=2){const i=r.map(d=>t[d]);i.sort((d,y)=>d.rect.x-y.rect.x);const a=[];for(let d=0;d<i.length-1;d++)a.push(Math.round(i[d+1].rect.x-(i[d].rect.x+i[d].rect.width)));const h=Math.round(i.reduce((d,y)=>d+y.rect.y,0)/i.length);n.push({labels:i.map(d=>d.label),type:"row",sharedEdge:h,gaps:a,avgGap:a.length?Math.round(a.reduce((d,y)=>d+y,0)/a.length):0}),r.forEach(d=>o.add(d))}}for(let s=0;s<t.length;s++){if(o.has(s))continue;const r=[s];for(let i=s+1;i<t.length;i++)o.has(i)||Math.abs(t[s].rect.x-t[i].rect.x)<ci&&r.push(i);if(r.length>=2){const i=r.map(d=>t[d]);i.sort((d,y)=>d.rect.y-y.rect.y);const a=[];for(let d=0;d<i.length-1;d++)a.push(Math.round(i[d+1].rect.y-(i[d].rect.y+i[d].rect.height)));const h=Math.round(i.reduce((d,y)=>d+y.rect.x,0)/i.length);n.push({labels:i.map(d=>d.label),type:"column",sharedEdge:h,gaps:a,avgGap:a.length?Math.round(a.reduce((d,y)=>d+y,0)/a.length):0}),r.forEach(d=>o.add(d))}}return n}function Gc(t){if(t.length<2)return[];const n=di(t.map(a=>({label:a.label,rect:a.originalRect}))),o=di(t.map(a=>({label:a.label,rect:a.currentRect}))),s=[],r=new Set;for(const a of n){const h=new Set(a.labels);let d=null,y=0;for(const p of o){const f=p.labels.filter(b=>h.has(b)).length;f>=2&&f>y&&(d=p,y=f)}if(d){const p=d.labels.filter(b=>h.has(b)),f=p.join(", ");if(d.type!==a.type){const b=a.type==="row"?"y":"x",R=d.type==="row"?"y":"x";s.push(`**${f}**: ${a.type} (${b}≈${a.sharedEdge}, ${a.avgGap}px gaps) → ${d.type} (${R}≈${d.sharedEdge}, ${d.avgGap}px gaps)`)}else if(Math.abs(a.sharedEdge-d.sharedEdge)>20||Math.abs(a.avgGap-d.avgGap)>5){const b=a.type==="row"?"y":"x",R=Math.abs(a.sharedEdge-d.sharedEdge)>20?` ${b}: ${a.sharedEdge} → ${d.sharedEdge}`:"",v=Math.abs(a.avgGap-d.avgGap)>5?` gaps: ${a.avgGap}px → ${d.avgGap}px`:"";s.push(`**${f}**: ${a.type} shifted —${R}${v}`)}p.forEach(b=>r.add(b))}else{const p=a.labels.join(", "),f=a.type==="row"?"y":"x";s.push(`**${p}**: ${a.type} (${f}≈${a.sharedEdge}) dissolved`),a.labels.forEach(b=>r.add(b))}}for(const a of o){if(a.labels.every(y=>r.has(y))||a.labels.filter(y=>!r.has(y)).length<2)continue;if(!n.some(y=>y.labels.filter(f=>a.labels.includes(f)).length>=2)){const y=a.type==="row"?"y":"x";s.push(`**${a.labels.join(", ")}**: new ${a.type} (${y}≈${a.sharedEdge}, ${a.avgGap}px gaps)`),a.labels.forEach(p=>r.add(p))}}const i=t.filter(a=>!r.has(a.label));if(i.length>=2){const a={};for(const h of i){const d=Math.round(h.currentRect.x/5)*5;(a[d]??(a[d]=[])).push(h.label)}for(const[h,d]of Object.entries(a))d.length>=2&&s.push(`**${d.join(", ")}**: shared left edge at x≈${h}`)}return s}function Ui(t){if(typeof document>"u")return{viewport:t,contentArea:null};const n=[],o=new Set,s=h=>{o.has(h)||h instanceof HTMLElement&&(h.hasAttribute("data-feedback-toolbar")||Us.has(h.tagName.toLowerCase())||(o.add(h),n.push(h)))},r=document.querySelector("main");r&&s(r);const i=document.querySelector("[role='main']");i&&s(i);for(const h of Array.from(document.body.children))if(s(h),h.children){for(const d of Array.from(h.children))if(s(d),d.children)for(const y of Array.from(d.children))s(y)}let a=null;for(const h of n){const d=h.getBoundingClientRect();if(d.height<50)continue;const y=getComputedStyle(h);if(y.maxWidth&&y.maxWidth!=="none"&&y.maxWidth!=="0px"){(!a||d.width<a.rect.width)&&(a={el:h,rect:d});continue}!a&&d.width<t.width-20&&d.width>100&&(a={el:h,rect:d})}if(a){const{el:h,rect:d}=a;return{viewport:t,contentArea:{width:Math.round(d.width),left:Math.round(d.left),right:Math.round(d.right),centerX:Math.round(d.left+d.width/2),selector:Rn(h)}}}return{viewport:t,contentArea:null}}function Vc(t){if(typeof document>"u")return null;const n=document.querySelector(t);if(!n?.parentElement)return null;const o=getComputedStyle(n.parentElement),s={parentDisplay:o.display,parentSelector:Rn(n.parentElement)};return o.display.includes("flex")&&(s.flexDirection=o.flexDirection),o.display.includes("grid")&&o.gridTemplateColumns!=="none"&&(s.gridCols=o.gridTemplateColumns),o.gap&&o.gap!=="normal"&&o.gap!=="0px"&&(s.gap=o.gap),s}function Qi(t,n){const o=n.contentArea,s=o?o.width:n.viewport.width,r=o?o.left:0,i=o?o.centerX:Math.round(n.viewport.width/2),a=Math.round(t.x-r),h=Math.round(r+s-(t.x+t.width)),d=(t.width/s*100).toFixed(1),y=t.x+t.width/2,p=Math.abs(y-i)<20,f=t.width/s>.95,b=[];return f?b.push("`width: 100%` of container"):b.push(`left \`${a}px\` in container, right \`${h}px\`, width \`${d}%\` (\`${Math.round(t.width)}px\`)`),p&&!f&&b.push("centered — `margin-inline: auto`"),b.join(" — ")}function qi(t){const{viewport:n,contentArea:o}=t;let s=`### Reference Frame
`;if(s+=`- Viewport: \`${n.width}×${n.height}px\`
`,o){const r=o;s+=`- Content area: \`${r.width}px\` wide, left edge at \`x=${r.left}\`, right at \`x=${r.right}\` (\`${r.selector}\`)
`,s+=`- Pixel → CSS translation:
`,s+=`  - **Horizontal position in container**: \`element.x - ${r.left}\` → use as \`margin-left\` or \`left\`
`,s+=`  - **Width as % of container**: \`element.width / ${r.width} × 100\` → use as \`width: X%\`
`,s+="  - **Vertical gap between elements**: `nextElement.y - (prevElement.y + prevElement.height)` → use as `margin-top` or `gap`\n",s+=`  - **Centered**: if \`|element.centerX - ${r.centerX}| < 20px\` → use \`margin-inline: auto\`
`}else s+=`- No distinct content container — elements positioned relative to full viewport
`,s+=`- Pixel → CSS translation:
`,s+=`  - **Width as % of viewport**: \`element.width / ${n.width} × 100\` → use as \`width: X%\`
`,s+=`  - **Centered**: if \`|(element.x + element.width/2) - ${Math.round(n.width/2)}| < 20px\` → use \`margin-inline: auto\`
`;return s+=`
`,s}function Kc(t){const n=Vc(t);if(!n)return null;let o=`\`${n.parentDisplay}\``;return n.flexDirection&&(o+=`, flex-direction: \`${n.flexDirection}\``),n.gridCols&&(o+=`, grid-template-columns: \`${n.gridCols}\``),n.gap&&(o+=`, gap: \`${n.gap}\``),`Parent: ${o} (\`${n.parentSelector}\`)`}function _i(t,n,o,s="standard"){if(t.length===0)return"";const r=[...t].sort((w,N)=>Math.abs(w.y-N.y)<20?w.x-N.x:w.y-N.y);let i="";if(o?.blankCanvas?(i+=`## Wireframe: New Page

`,o.wireframePurpose&&(i+=`> **Purpose:** ${o.wireframePurpose}
>
`),i+=`> ${t.length} component${t.length!==1?"s":""} placed — this is a standalone wireframe, not related to the current page.
>
> This wireframe is a rough sketch for exploring ideas.

`):i+=`## Design Layout

> ${t.length} component${t.length!==1?"s":""} placed

`,s==="compact")return i+=`### Components
`,r.forEach((w,N)=>{const G=Ht[w.type]?.label||w.type;i+=`${N+1}. **${G}** — \`${Math.round(w.width)}×${Math.round(w.height)}px\` at \`(${Math.round(w.x)}, ${Math.round(w.y)})\`
`,w.text&&(i+=`   - Note: "${w.text}"
`)}),i;const a=Ui(n);i+=qi(a),i+=`### Components
`,r.forEach((w,N)=>{const G=Ht[w.type]?.label||w.type,M={x:w.x,y:w.y,width:w.width,height:w.height};i+=`${N+1}. **${G}** — \`${Math.round(w.width)}×${Math.round(w.height)}px\` at \`(${Math.round(w.x)}, ${Math.round(w.y)})\`
`,w.text&&(i+=`   - Note: "${w.text}"
`);const A=Qs(M),Ne=Xi(A,{includeLeftRight:s==="detailed"||s==="forensic"});for(const Oe of Ne)i+=`   - ${Oe}
`;const U=Qi(M,a);U&&(i+=`   - CSS: ${U}
`)}),i+=`
### Layout Analysis
`;const h=[];for(const w of r){const N=h.find(G=>Math.abs(G.y-w.y)<30);N?N.items.push(w):h.push({y:w.y,items:[w]})}if(h.sort((w,N)=>w.y-N.y),h.forEach((w,N)=>{w.items.sort((M,A)=>M.x-A.x);const G=w.items.map(M=>Ht[M.type]?.label||M.type);if(w.items.length===1){const A=w.items[0].width>n.width*.8;i+=`- Row ${N+1} (y≈${Math.round(w.y)}): ${G[0]}${A?" — full width":""}
`}else i+=`- Row ${N+1} (y≈${Math.round(w.y)}): ${G.join(" | ")} — ${w.items.length} items side by side
`}),s==="detailed"||s==="forensic"){i+=`
### Spacing & Gaps
`;for(let w=0;w<r.length-1;w++){const N=r[w],G=r[w+1],M=Ht[N.type]?.label||N.type,A=Ht[G.type]?.label||G.type,Me=Math.round(G.y-(N.y+N.height)),Ne=Math.round(G.x-(N.x+N.width));Math.abs(N.y-G.y)<30?i+=`- ${M} → ${A}: \`${Ne}px\` horizontal gap
`:i+=`- ${M} → ${A}: \`${Me}px\` vertical gap
`}if(s==="forensic"&&r.length>2){i+=`
### All Pairwise Gaps
`;for(let w=0;w<r.length;w++)for(let N=w+1;N<r.length;N++){const G=r[w],M=r[N],A=Ht[G.type]?.label||G.type,Me=Ht[M.type]?.label||M.type,Ne=Math.round(M.y-(G.y+G.height)),U=Math.round(M.x-(G.x+G.width));i+=`- ${A} ↔ ${Me}: h=\`${U}px\` v=\`${Ne}px\`
`}}s==="forensic"&&(i+=`
### Z-Order (placement order)
`,t.forEach((w,N)=>{const G=Ht[w.type]?.label||w.type;i+=`${N}. ${G} at \`(${Math.round(w.x)}, ${Math.round(w.y)})\`
`}))}i+=`
### Suggested Implementation
`;const d=r.some(w=>w.type==="navigation"),y=r.some(w=>w.type==="hero"),p=r.some(w=>w.type==="sidebar"),f=r.some(w=>w.type==="footer"),b=r.filter(w=>w.type==="card"),R=r.filter(w=>w.type==="form"),v=r.filter(w=>w.type==="table"),D=r.filter(w=>w.type==="modal");if(d&&(i+=`- Top navigation bar with logo + nav links + CTA
`),y&&(i+=`- Hero section with heading, subtext, and call-to-action
`),p&&(i+=`- Sidebar layout — use CSS Grid with sidebar + main content area
`),b.length>1?i+=`- ${b.length}-column card grid — use CSS Grid or Flexbox
`:b.length===1&&(i+=`- Card component with image + content area
`),R.length>0&&(i+=`- ${R.length} form${R.length>1?"s":""} — add proper labels, validation, and submit handling
`),v.length>0&&(i+=`- Data table — consider sortable columns and pagination
`),D.length>0&&(i+=`- Modal dialog — add overlay backdrop and focus trapping
`),f&&(i+=`- Multi-column footer with links
`),s==="detailed"||s==="forensic"){if(i+=`
### CSS Suggestions
`,p){const w=r.find(N=>N.type==="sidebar");i+=`- \`display: grid; grid-template-columns: ${Math.round(w.width)}px 1fr;\`
`}if(b.length>1){const w=Math.round(b[0].width);i+=`- \`display: grid; grid-template-columns: repeat(${b.length}, ${w}px); gap: 16px;\`
`}d&&(i+="- Navigation: `position: sticky; top: 0; z-index: 50;`\n")}return i}function ui(t,n="standard",o){const{sections:s}=t,r=[];for(const p of s){const f=p.originalRect,b=p.currentRect,R=Math.abs(f.x-b.x)>1||Math.abs(f.y-b.y)>1,v=Math.abs(f.width-b.width)>1||Math.abs(f.height-b.height)>1,D=!!p.note;if(!R&&!v&&!D){n==="forensic"&&r.push({section:p,posMoved:!1,sizeChanged:!1});continue}r.push({section:p,posMoved:R,sizeChanged:v})}if(r.length===0||n!=="forensic"&&r.every(p=>!p.posMoved&&!p.sizeChanged&&!p.section.note))return"";let i=`## Suggested Layout Changes

`;const a=o?o.width:typeof window<"u"?window.innerWidth:0,h=o?o.height:typeof window<"u"?window.innerHeight:0,d=Ui({width:a,height:h});n!=="compact"&&(i+=qi(d)),n==="forensic"&&(i+=`> Detected at: \`${new Date(t.detectedAt).toISOString()}\`
`,i+=`> Total sections: ${s.length}

`);const y=p=>s.map(f=>({label:f.label,selector:f.selector,rect:p==="original"?f.originalRect:f.currentRect}));i+=`**Changes:**
`;for(const{section:p,posMoved:f,sizeChanged:b}of r){const R=p.originalRect,v=p.currentRect;if(!f&&!b){p.note?(i+=`- **${p.label}** — note only
`,i+=`  - Note: "${p.note}"
`):i+=`- ${p.label} — unchanged at (${Math.round(v.x)}, ${Math.round(v.y)}) ${Math.round(v.width)}×${Math.round(v.height)}px
`;continue}if(n==="compact"){f&&b?i+=`- Suggested: move **${p.label}** to (${Math.round(v.x)}, ${Math.round(v.y)}) ${Math.round(v.width)}×${Math.round(v.height)}px
`:f?i+=`- Suggested: move **${p.label}** to (${Math.round(v.x)}, ${Math.round(v.y)})
`:i+=`- Suggested: resize **${p.label}** to ${Math.round(v.width)}×${Math.round(v.height)}px
`,p.note&&(i+=`  - Note: "${p.note}"
`);continue}if(f&&b?i+=`- Suggested: move and resize **${p.label}**
`:f?i+=`- Suggested: move **${p.label}**
`:i+=`- Suggested: resize **${p.label}** from ${Math.round(R.width)}×${Math.round(R.height)}px to ${Math.round(v.width)}×${Math.round(v.height)}px
`,p.note&&(i+=`  - Note: "${p.note}"
`),f){const w=Qs(R,y("original")),N=Qs(v,y("current")),G=b?{width:R.width,height:R.height}:void 0;i+=`  - Currently ${qc(w,{x:R.x,y:R.y},G)}
`;const M=b?{width:v.width,height:v.height}:void 0,A=`at (${Math.round(v.x)}, ${Math.round(v.y)})`,Me=M?`, ${Math.round(M.width)}×${Math.round(M.height)}px`:"",U=Xi(N,{includeLeftRight:n==="detailed"||n==="forensic"});if(U.length>0){i+=`  - Suggested position ${A}${Me}: ${U[0]}
`;for(let F=1;F<U.length;F++)i+=`    ${U[F]}
`}else i+=`  - Suggested position ${A}${Me}
`;const Oe=Qi(v,d);Oe&&(i+=`  - CSS: ${Oe}
`)}const D=Kc(p.selector);if(D&&(i+=`  - ${D}
`),i+=`  - Selector: \`${p.selector}\`
`,n==="detailed"||n==="forensic"){const w=p.className?`${p.tagName}.${p.className.split(" ")[0]}`:p.tagName;w!==p.selector&&(i+=`  - Element: \`${w}\`
`),p.role&&(i+=`  - Role: \`${p.role}\`
`),n==="forensic"&&p.textSnippet&&(i+=`  - Text: "${p.textSnippet}"
`)}n==="forensic"&&(i+=`  - Original rect: \`{ x: ${Math.round(R.x)}, y: ${Math.round(R.y)}, w: ${Math.round(R.width)}, h: ${Math.round(R.height)} }\`
`,i+=`  - Current rect: \`{ x: ${Math.round(v.x)}, y: ${Math.round(v.y)}, w: ${Math.round(v.width)}, h: ${Math.round(v.height)} }\`
`)}if(n!=="compact"){const p=r.filter(b=>b.posMoved).map(b=>({label:b.section.label,originalRect:b.section.originalRect,currentRect:b.section.currentRect})),f=Gc(p);if(f.length>0){i+=`
### Layout Summary
`;for(const b of f)i+=`- ${b}
`}}if(n!=="compact"&&s.length>1){i+=`
### All Sections (current positions)
`;const p=[...s].sort((f,b)=>Math.abs(f.currentRect.y-b.currentRect.y)<20?f.currentRect.x-b.currentRect.x:f.currentRect.y-b.currentRect.y);for(const f of p){const b=f.currentRect,R=Math.abs(b.x-f.originalRect.x)>1||Math.abs(b.y-f.originalRect.y)>1||Math.abs(b.width-f.originalRect.width)>1||Math.abs(b.height-f.originalRect.height)>1;i+=`- ${f.label}: \`${Math.round(b.width)}×${Math.round(b.height)}px\` at \`(${Math.round(b.x)}, ${Math.round(b.y)})\`${R?" ← suggested":""}
`}}return i}var qs="feedback-annotations-",Gi=7;function nr(t){return`${qs}${t}`}function _n(t){if(typeof window>"u")return[];try{const n=localStorage.getItem(nr(t));if(!n)return[];const o=JSON.parse(n),s=Date.now()-Gi*24*60*60*1e3;return o.filter(r=>!r.timestamp||r.timestamp>s)}catch{return[]}}function Vi(t,n){if(!(typeof window>"u"))try{localStorage.setItem(nr(t),JSON.stringify(n))}catch{}}function Jc(){const t=new Map;if(typeof window>"u")return t;try{const n=Date.now()-Gi*24*60*60*1e3;for(let o=0;o<localStorage.length;o++){const s=localStorage.key(o);if(s?.startsWith(qs)){const r=s.slice(qs.length),i=localStorage.getItem(s);if(i){const h=JSON.parse(i).filter(d=>!d.timestamp||d.timestamp>n);h.length>0&&t.set(r,h)}}}}catch{}return t}function Ts(t,n,o){const s=n.map(r=>({...r,_syncedTo:o}));Vi(t,s)}var or="agentation-design-";function Zc(t){if(typeof window>"u")return[];try{const n=localStorage.getItem(`${or}${t}`);return n?JSON.parse(n):[]}catch{return[]}}function ed(t,n){if(!(typeof window>"u"))try{localStorage.setItem(`${or}${t}`,JSON.stringify(n))}catch{}}function td(t){if(!(typeof window>"u"))try{localStorage.removeItem(`${or}${t}`)}catch{}}var sr="agentation-rearrange-";function nd(t){if(typeof window>"u")return null;try{const n=localStorage.getItem(`${sr}${t}`);return n?JSON.parse(n):null}catch{return null}}function od(t,n){if(!(typeof window>"u"))try{localStorage.setItem(`${sr}${t}`,JSON.stringify(n))}catch{}}function sd(t){if(!(typeof window>"u"))try{localStorage.removeItem(`${sr}${t}`)}catch{}}var rr="agentation-wireframe-";function rd(t){if(typeof window>"u")return null;try{const n=localStorage.getItem(`${rr}${t}`);return n?JSON.parse(n):null}catch{return null}}function hi(t,n){if(!(typeof window>"u"))try{localStorage.setItem(`${rr}${t}`,JSON.stringify(n))}catch{}}function Uo(t){if(!(typeof window>"u"))try{localStorage.removeItem(`${rr}${t}`)}catch{}}var Ki="agentation-session-";function ir(t){return`${Ki}${t}`}function id(t){if(typeof window>"u")return null;try{return localStorage.getItem(ir(t))}catch{return null}}function Ds(t,n){if(!(typeof window>"u"))try{localStorage.setItem(ir(t),n)}catch{}}function ld(t){if(!(typeof window>"u"))try{localStorage.removeItem(ir(t))}catch{}}var Ji=`${Ki}toolbar-hidden`;function ad(){if(typeof window>"u")return!1;try{return sessionStorage.getItem(Ji)==="1"}catch{return!1}}function cd(t){if(!(typeof window>"u"))try{t&&sessionStorage.setItem(Ji,"1")}catch{}}async function Bs(t,n){const o=await fetch(`${t}/sessions`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:n})});if(!o.ok)throw new Error(`Failed to create session: ${o.status}`);return o.json()}async function mi(t,n){const o=await fetch(`${t}/sessions/${n}`);if(!o.ok)throw new Error(`Failed to get session: ${o.status}`);return o.json()}async function fi(t,n,o){!o.elementPath&&(o.element==="body"||o.element==="html")&&(o={...o,elementPath:o.element});const s=await fetch(`${t}/sessions/${n}/annotations`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)});if(!s.ok)throw new Error(`Failed to sync annotation: ${s.status}`);return s.json()}async function Ps(t,n,o){const s=await fetch(`${t}/annotations/${n}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)});if(!s.ok)throw new Error(`Failed to update annotation: ${s.status}`);return s.json()}async function Qo(t,n){const o=await fetch(`${t}/annotations/${n}`,{method:"DELETE"});if(!o.ok)throw new Error(`Failed to delete annotation: ${o.status}`)}var Xe={FunctionComponent:0,ClassComponent:1,IndeterminateComponent:2,HostRoot:3,HostPortal:4,HostComponent:5,HostText:6,Fragment:7,Mode:8,ContextConsumer:9,ContextProvider:10,ForwardRef:11,Profiler:12,SuspenseComponent:13,MemoComponent:14,SimpleMemoComponent:15,LazyComponent:16,IncompleteClassComponent:17,DehydratedFragment:18,SuspenseListComponent:19,ScopeComponent:21,OffscreenComponent:22,LegacyHiddenComponent:23,CacheComponent:24,TracingMarkerComponent:25,HostHoistable:26,HostSingleton:27,IncompleteFunctionComponent:28,Throw:29,ViewTransitionComponent:30,ActivityComponent:31},pi=new Set(["Component","PureComponent","Fragment","Suspense","Profiler","StrictMode","Routes","Route","Outlet","Root","ErrorBoundaryHandler","HotReload","Hot"]),gi=[/Boundary$/,/BoundaryHandler$/,/Provider$/,/Consumer$/,/^(Inner|Outer)/,/Router$/,/^Client(Page|Segment|Root)/,/^Segment(ViewNode|Node)$/,/^LayoutSegment/,/^Server(Root|Component|Render)/,/^RSC/,/Context$/,/^Hot(Reload)?$/,/^(Dev|React)(Overlay|Tools|Root)/,/Overlay$/,/Handler$/,/^With[A-Z]/,/Wrapper$/,/^Root$/],dd=[/Page$/,/View$/,/Screen$/,/Section$/,/Card$/,/List$/,/Item$/,/Form$/,/Modal$/,/Dialog$/,/Button$/,/Nav$/,/Header$/,/Footer$/,/Layout$/,/Panel$/,/Tab$/,/Menu$/];function _d(t){const n=t?.mode??"filtered";let o=pi;if(t?.skipExact){const s=t.skipExact instanceof Set?t.skipExact:new Set(t.skipExact);o=new Set([...pi,...s])}return{maxComponents:t?.maxComponents??6,maxDepth:t?.maxDepth??30,mode:n,skipExact:o,skipPatterns:t?.skipPatterns?[...gi,...t.skipPatterns]:gi,userPatterns:t?.userPatterns??dd,filter:t?.filter}}function ud(t){return t.replace(/([a-z])([A-Z])/g,"$1-$2").replace(/([A-Z])([A-Z][a-z])/g,"$1-$2").toLowerCase()}function hd(t,n=10){const o=new Set;let s=t,r=0;for(;s&&r<n;)s.className&&typeof s.className=="string"&&s.className.split(/\s+/).forEach(i=>{if(i.length>1){const a=i.replace(/[_][a-zA-Z0-9]{5,}.*$/,"").toLowerCase();a.length>1&&o.add(a)}}),s=s.parentElement,r++;return o}function md(t,n){const o=ud(t);for(const s of n){if(s===o)return!0;const r=o.split("-").filter(a=>a.length>2),i=s.split("-").filter(a=>a.length>2);for(const a of r)for(const h of i)if(a===h||a.includes(h)||h.includes(a))return!0}return!1}function fd(t,n,o,s){if(o.filter)return o.filter(t,n);switch(o.mode){case"all":return!0;case"filtered":return!(o.skipExact.has(t)||o.skipPatterns.some(r=>r.test(t)));case"smart":return o.skipExact.has(t)||o.skipPatterns.some(r=>r.test(t))?!1:!!(s&&md(t,s)||o.userPatterns.some(r=>r.test(t)));default:return!0}}var Wn=null,pd=new WeakMap;function As(t){return Object.keys(t).some(n=>n.startsWith("__reactFiber$")||n.startsWith("__reactInternalInstance$")||n.startsWith("__reactProps$"))}function gd(){if(Wn!==null)return Wn;if(typeof document>"u")return!1;if(document.body&&As(document.body))return Wn=!0,!0;const t=["#root","#app","#__next","[data-reactroot]"];for(const n of t){const o=document.querySelector(n);if(o&&As(o))return Wn=!0,!0}if(document.body){for(const n of document.body.children)if(As(n))return Wn=!0,!0}return Wn=!1,!1}var ao={map:pd};function yd(t){return Object.keys(t).find(o=>o.startsWith("__reactFiber$")||o.startsWith("__reactInternalInstance$"))||null}function xd(t){const n=yd(t);return n?t[n]:null}function Mn(t){return t?t.displayName?t.displayName:t.name?t.name:null:null}function bd(t){const{tag:n,type:o,elementType:s}=t;if(n===Xe.HostComponent||n===Xe.HostText||n===Xe.HostHoistable||n===Xe.HostSingleton||n===Xe.Fragment||n===Xe.Mode||n===Xe.Profiler||n===Xe.DehydratedFragment||n===Xe.HostRoot||n===Xe.HostPortal||n===Xe.ScopeComponent||n===Xe.OffscreenComponent||n===Xe.LegacyHiddenComponent||n===Xe.CacheComponent||n===Xe.TracingMarkerComponent||n===Xe.Throw||n===Xe.ViewTransitionComponent||n===Xe.ActivityComponent)return null;if(n===Xe.ForwardRef){const r=s;if(r?.render){const i=Mn(r.render);if(i)return i}return r?.displayName?r.displayName:Mn(o)}if(n===Xe.MemoComponent||n===Xe.SimpleMemoComponent){const r=s;if(r?.type){const i=Mn(r.type);if(i)return i}return r?.displayName?r.displayName:Mn(o)}if(n===Xe.ContextProvider){const r=o;return r?._context?.displayName?`${r._context.displayName}.Provider`:null}if(n===Xe.ContextConsumer){const r=o;return r?.displayName?`${r.displayName}.Consumer`:null}if(n===Xe.LazyComponent){const r=s;return r?._status===1&&r._result?Mn(r._result):null}return n===Xe.SuspenseComponent||n===Xe.SuspenseListComponent?null:n===Xe.IncompleteClassComponent||n===Xe.IncompleteFunctionComponent||n===Xe.FunctionComponent||n===Xe.ClassComponent||n===Xe.IndeterminateComponent?Mn(o):null}function wd(t){return t.length<=2||t.length<=3&&t===t.toLowerCase()}function vd(t,n){const o=_d(n),s=o.mode==="all";if(s){const d=ao.map.get(t);if(d!==void 0)return d}if(!gd()){const d={path:null,components:[]};return s&&ao.map.set(t,d),d}const r=o.mode==="smart"?hd(t):void 0,i=[];try{let d=xd(t),y=0;for(;d&&y<o.maxDepth&&i.length<o.maxComponents;){const p=bd(d);p&&!wd(p)&&fd(p,y,o,r)&&i.push(p),d=d.return,y++}}catch{const d={path:null,components:[]};return s&&ao.map.set(t,d),d}if(i.length===0){const d={path:null,components:[]};return s&&ao.map.set(t,d),d}const h={path:i.slice().reverse().map(d=>`<${d}>`).join(" "),components:i};return s&&ao.map.set(t,h),h}var co={FunctionComponent:0,IndeterminateComponent:2,ForwardRef:11,MemoComponent:14,SimpleMemoComponent:15};function kd(t){if(!t||typeof t!="object")return null;const n=Object.keys(t),o=n.find(i=>i.startsWith("__reactFiber$"));if(o)return t[o]||null;const s=n.find(i=>i.startsWith("__reactInternalInstance$"));if(s)return t[s]||null;const r=n.find(i=>{if(!i.startsWith("__react"))return!1;const a=t[i];return a&&typeof a=="object"&&"_debugSource"in a});return r&&t[r]||null}function po(t){if(!t.type||typeof t.type=="string")return null;if(typeof t.type=="object"||typeof t.type=="function"){const n=t.type;if(n.displayName)return n.displayName;if(n.name)return n.name}return null}function jd(t,n=50){let o=t,s=0;for(;o&&s<n;){if(o._debugSource)return{source:o._debugSource,componentName:po(o)};if(o._debugOwner?._debugSource)return{source:o._debugOwner._debugSource,componentName:po(o._debugOwner)};o=o.return,s++}return null}function Sd(t){let n=t,o=0;const s=50;for(;n&&o<s;){const r=n,i=["_debugSource","__source","_source","debugSource"];for(const a of i){const h=r[a];if(h&&typeof h=="object"&&"fileName"in h)return{source:h,componentName:po(n)}}if(n.memoizedProps){const a=n.memoizedProps;if(a.__source&&typeof a.__source=="object"){const h=a.__source;if(h.fileName&&h.lineNumber)return{source:{fileName:h.fileName,lineNumber:h.lineNumber,columnNumber:h.columnNumber},componentName:po(n)}}}n=n.return,o++}return null}var qo=new Map;function Cd(t){const n=t.tag,o=t.type,s=t.elementType;if(typeof o=="string"||o==null||typeof o=="function"&&o.prototype?.isReactComponent)return null;if((n===co.FunctionComponent||n===co.IndeterminateComponent)&&typeof o=="function")return o;if(n===co.ForwardRef&&s){const r=s.render;if(typeof r=="function")return r}if((n===co.MemoComponent||n===co.SimpleMemoComponent)&&s){const r=s.type;if(typeof r=="function")return r}return typeof o=="function"?o:null}function Md(){const t=Sl,n=t.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;if(n&&"H"in n)return{get:()=>n.H,set:s=>{n.H=s}};const o=t.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;if(o){const s=o.ReactCurrentDispatcher;if(s&&"current"in s)return{get:()=>s.current,set:r=>{s.current=r}}}return null}function $d(t,n){const o=t.split(`
`),s=[/source-location/,/\/dist\/index\./,/node_modules\//,/react-dom/,/react\.development/,/react\.production/,/chunk-[A-Z0-9]+/i,/\/_next\/static\/chunks\//,/\/\.vite\/deps\//,/\/_astro\//,/\/assets\/[^\s/]+[-.][\w-]{8,}\.m?js(?:[?:]|$)/,/react-stack-bottom-frame/,/react-reconciler/,/scheduler/,/<anonymous>/],r=/^\s*at\s+(?:.*?\s+\()?(.+?):(\d+):(\d+)\)?$/,i=/^[^@]*@(.+?):(\d+):(\d+)$/;for(const a of o){const h=a.trim();if(!h||s.some(y=>y.test(h)))continue;if(n){const y=n.replace(/^bound /,"").replace(/[.*+?^${}()|[\]\\]/g,"\\$&");if(!new RegExp(`(?:at (?:Object\\.)?|^)${y}(?: \\(|@| \\[)`).test(h))continue}const d=r.exec(h)||i.exec(h);if(d)return{fileName:d[1],line:parseInt(d[2],10),column:parseInt(d[3],10)}}return null}function Rd(t){let n=t;return n=n.replace(/[?#].*$/,""),n=n.replace(/^turbopack:\/\/\/\[project\]\//,""),n=n.replace(/^webpack-internal:\/\/\/\.\//,""),n=n.replace(/^webpack-internal:\/\/\//,""),n=n.replace(/^webpack:\/\/\/\.\//,""),n=n.replace(/^webpack:\/\/\//,""),n=n.replace(/^turbopack:\/\/\//,""),n=n.replace(/^https?:\/\/[^/]+\//,""),n=n.replace(/^file:\/\/\//,"/"),n=n.replace(/^\([^)]+\)\/\.\//,""),n=n.replace(/^\.\//,""),n}function Ed(t){const n=Cd(t);if(!n)return null;if(qo.has(n))return qo.get(n);const o=Md();if(!o)return qo.set(n,null),null;const s=o.get();let r=null;try{const i=new Proxy({},{get(){throw new Error("probe")}});o.set(i);try{n({})}catch(a){if(a instanceof Error&&a.message==="probe"&&a.stack){const h=$d(a.stack,n.name);h&&(r={fileName:Rd(h.fileName),lineNumber:h.line,columnNumber:h.column,componentName:po(t)||void 0})}}}finally{o.set(s)}return qo.set(n,r),r}function Id(t,n=15){let o=t,s=0;for(;o&&s<n;){const r=Ed(o);if(r)return r;o=o.return,s++}return null}function Gs(t){const n=kd(t);if(!n)return{found:!1,reason:"no-fiber",isReactApp:!1,isProduction:!1};let o=jd(n);if(o||(o=Sd(n)),o?.source)return{found:!0,source:{fileName:o.source.fileName,lineNumber:o.source.lineNumber,columnNumber:o.source.columnNumber,componentName:o.componentName||void 0},isReactApp:!0,isProduction:!1};const s=Id(n);return s?{found:!0,source:s,isReactApp:!0,isProduction:!1}:{found:!1,reason:"no-debug-source",isReactApp:!0,isProduction:!1}}function Nd(t,n="path"){const{fileName:o,lineNumber:s,columnNumber:r}=t;let i=`${o}:${s}`;return r!==void 0&&(i+=`:${r}`),n==="vscode"?`vscode://file${o.startsWith("/")?"":"/"}${i}`:i}function Ld(t,n=10){let o=t,s=0;for(;o&&s<n;){const r=Gs(o);if(r.found)return r;o=o.parentElement,s++}return Gs(t)}var _o=[{value:"compact",label:"Compact"},{value:"standard",label:"Standard"},{value:"detailed",label:"Detailed"},{value:"forensic",label:"Forensic"}];function Zo(t,n){let o=`## Page Feedback: ${t}
`;const s=n?.replace(/[\r\n\t]+/g," ").trim();return s&&(o+=`**App:** ${s.replace(/[\\`*_\[\]<>]/g,"\\$&")}
`),o}function yi(t,n,o="standard",s={}){if(t.length===0)return"";const r=typeof window<"u"?`${window.innerWidth}×${window.innerHeight}`:"unknown";let i=Zo(n,s.appName);return o==="forensic"?(i+=`
**Environment:**
`,i+=`- Viewport: ${r}
`,typeof window<"u"&&(i+=`- URL: ${window.location.href}
`,i+=`- User Agent: ${navigator.userAgent}
`,i+=`- Timestamp: ${new Date().toISOString()}
`,i+=`- Device Pixel Ratio: ${window.devicePixelRatio}
`),i+=`
---
`):o!=="compact"&&(i+=`**Viewport:** ${r}
`),i+=`
`,t.forEach((a,h)=>{o==="compact"?(i+=`${h+1}. **${a.element}**${a.sourceFile?` (${a.sourceFile})`:""}: ${a.comment}`,a.selectedText&&(i+=` (re: "${a.selectedText.slice(0,30)}${a.selectedText.length>30?"...":""}")`),i+=`
`):o==="forensic"?(i+=`### ${h+1}. ${a.element}
`,a.isMultiSelect&&a.fullPath&&(i+=`*Forensic data shown for first element of selection*
`),a.fullPath&&(i+=`**Full DOM Path:** ${a.fullPath}
`),a.cssClasses&&(i+=`**CSS Classes:** ${a.cssClasses}
`),a.boundingBox&&(i+=`**Position:** x:${Math.round(a.boundingBox.x)}, y:${Math.round(a.boundingBox.y)} (${Math.round(a.boundingBox.width)}×${Math.round(a.boundingBox.height)}px)
`),i+=`**Annotation at:** ${a.x.toFixed(1)}% from left, ${Math.round(a.y)}px from top
`,a.selectedText&&(i+=`**Selected text:** "${a.selectedText}"
`),a.nearbyText&&!a.selectedText&&(i+=`**Context:** ${a.nearbyText.slice(0,100)}
`),a.computedStyles&&(i+=`**Computed Styles:** ${a.computedStyles}
`),a.accessibility&&(i+=`**Accessibility:** ${a.accessibility}
`),a.nearbyElements&&(i+=`**Nearby Elements:** ${a.nearbyElements}
`),a.sourceFile&&(i+=`**Source:** ${a.sourceFile}
`),a.reactComponents&&(i+=`**React:** ${a.reactComponents}
`),i+=`**Feedback:** ${a.comment}

`):(i+=`### ${h+1}. ${a.element}
`,i+=`**Location:** ${a.elementPath}
`,a.sourceFile&&(i+=`**Source:** ${a.sourceFile}
`),a.reactComponents&&(i+=`**React:** ${a.reactComponents}
`),o==="detailed"&&(a.cssClasses&&(i+=`**Classes:** ${a.cssClasses}
`),a.boundingBox&&(i+=`**Position:** ${Math.round(a.boundingBox.x)}px, ${Math.round(a.boundingBox.y)}px (${Math.round(a.boundingBox.width)}×${Math.round(a.boundingBox.height)}px)
`)),a.selectedText&&(i+=`**Selected text:** "${a.selectedText}"
`),o==="detailed"&&a.nearbyText&&!a.selectedText&&(i+=`**Context:** ${a.nearbyText.slice(0,100)}
`),i+=`**Feedback:** ${a.comment}

`)}),i.trim()}function xi(t,n,o="markdown"){return o==="markdown"?n:[...new Set(t.map(s=>o==="source"?s.sourceFile:o==="classes"?s.cssClasses:s.attributes?.[o.attribute]).filter(s=>typeof s=="string"&&s.length>0))].join(`
`)}async function Td(t){if(typeof window>"u")return!1;try{if(navigator.clipboard?.writeText)return await navigator.clipboard.writeText(t),!0}catch{}return Dd(t)}function Dd(t){const n=document.createElement("textarea");let o=document.activeElement;for(;o?.shadowRoot?.activeElement;)o=o.shadowRoot.activeElement;const s=o instanceof HTMLInputElement||o instanceof HTMLTextAreaElement?o:null,r=s&&s.selectionStart!==null?{start:s.selectionStart,end:s.selectionEnd,direction:s.selectionDirection}:null,i=document.getSelection(),a=i?Array.from({length:i.rangeCount},(h,d)=>i.getRangeAt(d).cloneRange()):[];try{return n.value=t,n.setAttribute("readonly",""),n.style.cssText="position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none;",document.body.appendChild(n),n.focus({preventScroll:!0}),n.select(),n.setSelectionRange(0,t.length),document.execCommand("copy")}catch{return!1}finally{if(n.remove(),o instanceof HTMLElement&&o.isConnected&&(o.focus({preventScroll:!0}),s&&r&&s.setSelectionRange(r.start,r.end,r.direction)),i){i.removeAllRanges();for(const h of a)i.addRange(h)}}}function bi(t){if(!t)return t;try{const n=new URL(t,"http://agentation.invalid");return n.pathname+n.search+n.hash}catch{return t}}function wi(t,n,o=[]){const s=new Map,r=new Map(o.map(h=>[h.id,h]));let i=!1;async function a(h,d){if(i||d.running||d.timer)return;const y=d.desired,p=n.get(h);if(!y&&!p){s.delete(h),n.delete(h);return}const f=y?JSON.stringify(y):void 0;if(!(y&&p&&d.synced===f)){d.running=!0;try{if(!y)await t.remove(p),n.delete(h),d.synced=void 0;else if(p)await t.update(p,y),d.synced=f;else{n.set(h,"");const b=await t.create(y);n.set(h,b.id),d.synced=f}d.retries=0,d.running=!1,!i&&s.get(h)===d&&a(h,d)}catch(b){if(d.running=!1,!i&&s.get(h)===d&&(console.warn("[Agentation] Failed to sync layout feedback:",b),n.get(h)&&d.retries<3)){const R=500*2**d.retries++;d.timer=ze(()=>{d.timer=void 0,a(h,d)},R)}}}}return{replace(h){const d=new Map(h.map(y=>[y.id,y]));for(const[y,p]of d){let f=s.get(y);if(!f){f={running:!1,retries:0},s.set(y,f);const b=[...r.values()].find(R=>R.kind===p.kind&&bi(R.url)===bi(p.url)&&(p.kind==="placement"?R.timestamp===p.timestamp&&R.element===p.element:R.element===p.element));b&&(n.set(y,b.id),r.delete(b.id))}JSON.stringify(f.desired)!==JSON.stringify(p)&&(f.retries=0,f.timer&&clearTimeout(f.timer),f.timer=void 0),f.desired=p}for(const[y,p]of s)d.has(y)||(p.desired=void 0),a(y,p)},forget(h){const d=s.get(h);d?.timer&&clearTimeout(d.timer),s.delete(h),n.delete(h)},dispose(){i=!0;for(const h of s.values())h.timer&&clearTimeout(h.timer)}}}function Bd(t,n,o,s){let r=!1,i,a,h=1e3,d;const y=R=>{!r&&(R?.status==="resolved"||R?.status==="dismissed")&&s(R)},p=async()=>{if(r||d||!o())return;const R=new AbortController;d=R;const v=ze(()=>R.abort(),5e3);try{const D=await fetch(`${t}/sessions/${n}`,{signal:R.signal});if(!D.ok)return;const w=await D.json();!r&&!R.signal.aborted&&Array.isArray(w.annotations)&&w.annotations.forEach(y)}catch{}finally{clearTimeout(v),d===R&&(d=void 0)}},f=()=>{if(r)return;const R=new EventSource(`${t}/sessions/${n}/events`),v=()=>{h=1e3,p()},D=N=>{try{y(JSON.parse(N.data).payload)}catch{}},w=()=>{R.readyState!==EventSource.CLOSED||r||a!==void 0||(i?.(),a=ze(()=>{a=void 0,f()},h),h=Math.min(h*2,1e4))};R.addEventListener("open",v),R.addEventListener("annotation.updated",D),R.addEventListener("error",w),i=()=>{R.removeEventListener("open",v),R.removeEventListener("annotation.updated",D),R.removeEventListener("error",w),R.close()}};f();const b=Ei(()=>{p()},1e4);return()=>{r=!0,i?.(),a!==void 0&&clearTimeout(a),clearInterval(b),d?.abort()}}var Pd=`.styles-module__surface___7qnpJ {
  padding: 0;
  width: var(--preview-width, 200px);
  max-width: calc(100vw - 24px);
  overflow: auto;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  border-radius: 12px;
  z-index: inherit;
  will-change: auto;
  transform: translateX(-50%);
  transition: left 200ms cubic-bezier(0.2, 0.8, 0.2, 1), top 200ms cubic-bezier(0.2, 0.8, 0.2, 1), transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1), width 200ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 100ms ease-out, visibility 0s 200ms;
}
.styles-module__surface___7qnpJ[data-positioning] {
  transition: none;
}
.styles-module__surface___7qnpJ[data-direct-entry] *, .styles-module__surface___7qnpJ[data-direct-entry] *::before, .styles-module__surface___7qnpJ[data-direct-entry] *::after {
  transition: none !important;
}
.styles-module__surface___7qnpJ[data-state=preview], .styles-module__surface___7qnpJ[data-state=edit] {
  opacity: 1;
  visibility: visible;
  transition-delay: 0s;
}
.styles-module__surface___7qnpJ[data-state=edit], .styles-module__surface___7qnpJ[data-annotation-popup][data-state=hidden] {
  width: 280px;
  border-radius: 16px;
}
.styles-module__surface___7qnpJ[data-state=edit] {
  pointer-events: auto;
}
.styles-module__surface___7qnpJ[data-state=preview] {
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.08);
}
[data-agentation-theme=light] .styles-module__surface___7qnpJ[data-state=preview] {
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.12), 0 0 0 1px rgba(0, 0, 0, 0.06);
}

@media (prefers-reduced-motion: reduce) {
  .styles-module__surface___7qnpJ {
    transition: opacity 100ms ease-out, visibility 0s 100ms;
  }
}`,Ad={surface:"styles-module__surface___7qnpJ"},Od=l.forwardRef(function({annotation:n,editing:o,exiting:s,restorePreview:r,editorProps:i,lightMode:a,scrollY:h,onExited:d},y){const p=l.useRef({annotation:n,editorProps:i}),f=n??p.current.annotation,b=n?i:p.current.editorProps,R=l.useRef(null),v=l.useRef(null),D=l.useRef(),w=l.useRef(h),N=o&&!s?"edit":n&&(!o||r)?"preview":"hidden",G=N==="preview"||!o;return l.useLayoutEffect(()=>{n&&(p.current={annotation:n,editorProps:i})},[n,i]),l.useLayoutEffect(()=>{const M=R.current;if(!M||!f)return;const A=N==="edit"&&(D.current!==f.id||M.dataset.state==="hidden"&&getComputedStyle(M).opacity==="0");A&&(M.dataset.directEntry="true");const Me=()=>{const Oe=f.x/100*window.innerWidth,F=f.isFixed?f.y:f.y-h,me=N==="preview"||!o,ne=parseFloat(M.style.getPropertyValue("--preview-width"))||200,z=Math.min(ne,window.innerWidth-24),ve=Math.max(12,Math.min(window.innerWidth-z-12,Oe-z/2)),Q=me?z:Math.min(280,window.innerWidth-24),V=Math.min(me?12:20,(window.innerWidth-Q)/2),oe=F>window.innerHeight-(me?101:290);M.style.left=`${Math.max(V,Math.min(window.innerWidth-Q-V,ve))}px`,M.style.right="auto",M.style.top=`${Math.max(12,Math.min(window.innerHeight-12,F+(oe?-21:21)))}px`,M.style.bottom="auto",M.style.transform=oe?"translateY(-100%)":"translateY(0)",M.style.maxHeight=`${Math.max(100,oe?F-33:window.innerHeight-F-33)}px`},Ne=D.current!==f.id||w.current!==h||M.dataset.state==="hidden";Ne&&(M.dataset.positioning="true"),Me(),(Ne||A)&&M.getBoundingClientRect(),delete M.dataset.positioning,delete M.dataset.directEntry,M.dataset.state=N,M.inert=N!=="edit",D.current=f.id,w.current=h;const U=()=>{M.dataset.positioning="true",Me(),M.getBoundingClientRect(),delete M.dataset.positioning};return window.addEventListener("resize",U),()=>window.removeEventListener("resize",U)},[f?.id,f?.x,f?.y,f?.isFixed,N,o,h,f?.comment]),l.useLayoutEffect(()=>{o&&!s&&v.current?.focus()},[o,s,f?.id]),Zs(R,s,d),l.useImperativeHandle(y,()=>({shake(){R.current?.animate?.([{translate:"0px"},{translate:"-3px"},{translate:"3px"},{translate:"-2px"},{translate:"2px"},{translate:"0px"}],{duration:250}),v.current?.focus()}}),[]),!f||!b?null:e.jsx("div",{ref:R,className:`${Se.popup} ${Ad.surface} ${a?Se.light:""}`,"data-feedback-toolbar":!0,"data-annotation-card":!0,"data-annotation-popup":o?"":void 0,"data-state":"hidden","aria-hidden":N==="hidden",onClick:M=>M.stopPropagation(),onKeyDownCapture:M=>{M.key!=="Escape"||M.nativeEvent.isComposing||!o||(M.preventDefault(),M.stopPropagation(),b.onCancel())},children:e.jsx(Ai,{ref:v,...b,variant:"card",preview:G,resetOnPreview:!o,disabled:!o||s},f.id)})}),Fd=`@keyframes styles-module__markerIn___x4G8D {
  0% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.3);
  }
  100% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
}
@keyframes styles-module__markerOut___6VhQN {
  0% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.3);
  }
}
@keyframes styles-module__renumberRoll___akV9B {
  0% {
    transform: translateX(-40%);
    opacity: 0;
  }
  100% {
    transform: translateX(0);
    opacity: 1;
  }
}
.styles-module__marker___9CKF7 {
  padding: 0;
  border: 0;
  box-sizing: border-box;
  font-family: inherit;
  line-height: 1;
  text-align: center;
  appearance: none;
  position: absolute;
  width: 22px;
  height: 22px;
  background: var(--agentation-color-blue);
  color: white;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.6875rem;
  font-weight: 600;
  transform: translate(-50%, -50%) scale(1);
  opacity: 1;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2), inset 0 0 0 1px rgba(0, 0, 0, 0.04);
  -webkit-user-select: none;
  user-select: none;
  will-change: transform, opacity;
  contain: layout style;
  z-index: 1;
}
.styles-module__marker___9CKF7 > * {
  pointer-events: none;
}
.styles-module__marker___9CKF7:focus-visible {
  outline: 2px solid var(--agentation-color-accent);
  outline-offset: 3px;
}
.styles-module__marker___9CKF7:hover, .styles-module__marker___9CKF7:focus-visible, .styles-module__marker___9CKF7.styles-module__previewVisible___imMag {
  z-index: 2;
}
.styles-module__marker___9CKF7:not(.styles-module__enter___8kI3q):not(.styles-module__exit___KBdR3):not(.styles-module__clearing___8rM7K):not(.styles-module__confirm___BtMvq) {
  transition: background-color 0.15s ease, transform 0.1s ease, z-index 0s 0.1s;
}
.styles-module__marker___9CKF7:not(.styles-module__enter___8kI3q):not(.styles-module__exit___KBdR3):not(.styles-module__clearing___8rM7K):not(.styles-module__confirm___BtMvq):hover, .styles-module__marker___9CKF7:not(.styles-module__enter___8kI3q):not(.styles-module__exit___KBdR3):not(.styles-module__clearing___8rM7K):not(.styles-module__confirm___BtMvq):focus-visible, .styles-module__marker___9CKF7:not(.styles-module__enter___8kI3q):not(.styles-module__exit___KBdR3):not(.styles-module__clearing___8rM7K):not(.styles-module__confirm___BtMvq).styles-module__previewVisible___imMag {
  transition-delay: 0s;
}
.styles-module__marker___9CKF7.styles-module__enter___8kI3q {
  animation: styles-module__markerIn___x4G8D 0.25s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.styles-module__marker___9CKF7.styles-module__confirm___BtMvq {
  animation: styles-module__markerConfirm___RT4Sk 220ms ease-out both;
}
.styles-module__marker___9CKF7.styles-module__exit___KBdR3 {
  animation: styles-module__markerOut___6VhQN 0.2s ease-out both;
  pointer-events: none;
}
.styles-module__marker___9CKF7.styles-module__clearing___8rM7K {
  animation: styles-module__markerOut___6VhQN 0.15s ease-out both;
  pointer-events: none;
}
.styles-module__marker___9CKF7:not(.styles-module__enter___8kI3q):not(.styles-module__exit___KBdR3):not(.styles-module__clearing___8rM7K):not(.styles-module__confirm___BtMvq):hover {
  transform: translate(-50%, -50%) scale(1.1);
}
.styles-module__marker___9CKF7.styles-module__pending___BiY-U {
  background-color: var(--agentation-color-blue);
  cursor: default;
}
.styles-module__marker___9CKF7.styles-module__pending___BiY-U.styles-module__exit___KBdR3 {
  animation-duration: 150ms;
}
.styles-module__marker___9CKF7.styles-module__multiSelect___CPfTC {
  background-color: var(--agentation-color-green);
  width: 26px;
  height: 26px;
  border-radius: 6px;
  font-size: 0.75rem;
}
.styles-module__marker___9CKF7.styles-module__multiSelect___CPfTC.styles-module__pending___BiY-U {
  background-color: var(--agentation-color-green);
}
.styles-module__marker___9CKF7.styles-module__hovered___-mg2N {
  background-color: var(--agentation-color-red);
}

.styles-module__renumber___16lvD {
  display: block;
  animation: styles-module__renumberRoll___akV9B 0.2s ease-out;
}

@keyframes styles-module__markerConfirm___RT4Sk {
  0% {
    transform: translate(-50%, -50%) scale(1);
  }
  25% {
    transform: translate(-50%, -50%) scale(0.94);
  }
  65% {
    transform: translate(-50%, -50%) scale(1.06);
  }
  100% {
    transform: translate(-50%, -50%) scale(1);
  }
}
.styles-module__number___1JFu9 {
  display: block;
}

.styles-module__numberGlyph___qchdk {
  display: block;
  opacity: 1;
  transform: translateY(0);
  filter: blur(0);
  transition: opacity 140ms ease-out, transform 180ms cubic-bezier(0.22, 1, 0.36, 1), filter 140ms ease-out;
}

.styles-module__actionGlyph___AFRt0 {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  opacity: 0;
  transform: translateY(2px) scale(0.8) rotate(-12deg);
  filter: blur(1px);
  transition: opacity 120ms ease-out, transform 160ms cubic-bezier(0.22, 1, 0.36, 1), filter 120ms ease-out;
}

.styles-module__actionVisible___Kb--l .styles-module__numberGlyph___qchdk {
  opacity: 0;
  transform: translateY(-2px) scale(0.8);
  filter: blur(1px);
}
.styles-module__actionVisible___Kb--l .styles-module__actionGlyph___AFRt0 {
  opacity: 1;
  transform: translateY(0) scale(1) rotate(0);
  filter: blur(0);
}

.styles-module__plus___xslMP {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  opacity: 0;
  transform: rotate(-90deg) scale(0.6);
  filter: blur(1px);
  transition: opacity 100ms ease-out, transform 140ms ease-out, filter 100ms ease-out;
  pointer-events: none;
}

.styles-module__pending___BiY-U .styles-module__numberGlyph___qchdk {
  opacity: 0;
  transform: translateY(5px);
  filter: blur(2px);
}
.styles-module__pending___BiY-U .styles-module__plus___xslMP {
  opacity: 1;
  transform: rotate(0) scale(1);
  filter: blur(0);
}

@media (prefers-reduced-motion: reduce) {
  .styles-module__marker___9CKF7.styles-module__enter___8kI3q, .styles-module__marker___9CKF7.styles-module__exit___KBdR3, .styles-module__marker___9CKF7.styles-module__clearing___8rM7K, .styles-module__marker___9CKF7.styles-module__confirm___BtMvq {
    animation-duration: 1ms;
    animation-delay: 0ms !important;
  }
  .styles-module__numberGlyph___qchdk, .styles-module__actionGlyph___AFRt0, .styles-module__plus___xslMP {
    transition: opacity 100ms ease-out;
    transform: none;
    filter: none;
  }
  .styles-module__pending___BiY-U .styles-module__numberGlyph___qchdk, .styles-module__pending___BiY-U .styles-module__plus___xslMP,
  .styles-module__actionVisible___Kb--l .styles-module__numberGlyph___qchdk, .styles-module__actionVisible___Kb--l .styles-module__actionGlyph___AFRt0 {
    transform: none;
    filter: none;
  }
}`,ft={marker:"styles-module__marker___9CKF7",previewVisible:"styles-module__previewVisible___imMag",enter:"styles-module__enter___8kI3q",exit:"styles-module__exit___KBdR3",clearing:"styles-module__clearing___8rM7K",confirm:"styles-module__confirm___BtMvq",pending:"styles-module__pending___BiY-U",multiSelect:"styles-module__multiSelect___CPfTC",hovered:"styles-module__hovered___-mg2N",renumber:"styles-module__renumber___16lvD",number:"styles-module__number___1JFu9",numberGlyph:"styles-module__numberGlyph___qchdk",actionGlyph:"styles-module__actionGlyph___AFRt0",actionVisible:"styles-module__actionVisible___Kb--l",plus:"styles-module__plus___xslMP"},vi=l.memo(function({annotation:n,pending:o=!1,globalIndex:s,layerIndex:r,layerSize:i,isExiting:a,isClearing:h,isAnimated:d,isNew:y,isHovered:p,isRemoving:f,onRemoveComplete:b,isEditingAny:R,renumberFrom:v,markerClickBehavior:D,onHoverEnter:w,onEnterComplete:N,onHoverLeave:G,onClick:M,onContextMenu:A}){const[Me,Ne]=l.useState(d),U=l.useRef(o),[Oe,F]=l.useState(!1),me=U.current&&!o&&Me&&!Oe;l.useLayoutEffect(()=>{a&&Ne(!1)},[a]);const ne=l.useRef(null),z=l.useRef({action:!1,delete:!1}),ve=p&&!R,Q=ve&&D==="delete";l.useLayoutEffect(()=>{f||(z.current={action:ve,delete:Q})},[f,ve,Q]);const V=f?z.current.action:ve,oe=f?z.current.delete:Q;Zs(ne,f,()=>b(n.id));const ot=n.isMultiSelect,$e=ot?"var(--agentation-color-green)":"var(--agentation-color-accent)",Fe=h?ft.clearing:a||f?ft.exit:me?ft.confirm:!d&&!Me?ft.enter:"",Re=h?`${Math.min(r*20,120)}ms`:f||o||me?"0ms":a?`${(i-1-r)*20}ms`:`${y?0:r*20}ms`;return e.jsxs("button",{ref:ne,type:"button","aria-label":o?"Pending annotation":`${D==="delete"?"Delete":"Edit"} annotation ${s+1}: ${n.element}`,disabled:o||a||f||h,tabIndex:o||R?-1:0,className:`${ft.marker} ${o?ft.pending:""} ${ot?ft.multiSelect:""} ${Fe} ${!o&&V?ft.actionVisible:""} ${oe?ft.hovered:""} ${p&&!R&&!f?ft.previewVisible:""}`,"data-annotation-marker":o?void 0:"","data-annotation-pending":o?"":void 0,style:{left:`${n.x}%`,top:n.y,backgroundColor:oe?void 0:$e,animationDelay:Re},onAnimationEnd:Ze=>{Ze.target===Ze.currentTarget&&(Fe===ft.enter||Fe===ft.confirm)&&(Ne(!0),o||F(!0),o||N(n.id))},onMouseOver:()=>{o||w(n)},onMouseOut:Ze=>{const ht=Ze.relatedTarget;(!(ht instanceof Node)||!Ze.currentTarget.contains(ht))&&G(n.id)},onFocus:Ze=>{!o&&Ze.currentTarget.matches(":focus-visible")&&w(n)},onBlur:()=>G(n.id),onClick:Ze=>{Ze.stopPropagation(),!o&&!a&&!f&&M(n,Ze.currentTarget)},onContextMenu:A?Ze=>{D==="delete"&&(Ze.preventDefault(),Ze.stopPropagation(),!o&&!a&&!f&&A(n,Ze.currentTarget))}:void 0,children:[e.jsx("span",{className:`${ft.number} ${v!==null&&s>=v?ft.renumber:""}`,"aria-hidden":"true",children:e.jsx("span",{className:ft.numberGlyph,children:s+1})},s),e.jsx("span",{className:ft.actionGlyph,"aria-hidden":"true",children:D==="delete"?e.jsx(ra,{size:ot?18:16}):e.jsx(aa,{size:16})}),U.current&&e.jsx("span",{className:ft.plus,"aria-hidden":"true",children:e.jsx(Kl,{size:12})})]})}),Wd=`.styles-module__switchContainer___Ka-AB {
  display: flex;
  align-items: center;
  position: relative;
  padding: 2px;
  width: 24px;
  height: 16px;
  border-radius: 8px;
  background-color: #cdcdcd;
  transition: background-color 0.15s, opacity 0.15s;
}
[data-agentation-theme=dark] .styles-module__switchContainer___Ka-AB {
  background-color: #484848;
}
.styles-module__switchContainer___Ka-AB:has(.styles-module__switchInput___kYDSD:checked) {
  background-color: var(--agentation-color-blue);
}
.styles-module__switchContainer___Ka-AB:has(.styles-module__switchInput___kYDSD:disabled) {
  opacity: 0.3;
}

.styles-module__switchInput___kYDSD {
  position: absolute;
  z-index: 1;
  inset: 0;
  border-radius: inherit;
  opacity: 0;
  cursor: pointer;
}
.styles-module__switchInput___kYDSD:disabled {
  cursor: not-allowed;
}

.styles-module__switchThumb___4sCPH {
  border-radius: 50%;
  width: 12px;
  height: 12px;
  background-color: #fff;
  transition: transform 0.15s;
}
.styles-module__switchContainer___Ka-AB[data-checked] .styles-module__switchThumb___4sCPH {
  transform: translateX(8px);
}`,Os={switchContainer:"styles-module__switchContainer___Ka-AB",switchInput:"styles-module__switchInput___kYDSD",switchThumb:"styles-module__switchThumb___4sCPH"},Fs=({className:t="",checked:n,onChange:o,...s})=>e.jsxs("div",{className:`${Os.switchContainer} ${t}`,"data-checked":n?"":void 0,children:[e.jsx("input",{className:Os.switchInput,checked:n,onChange:o,type:"checkbox",...s}),e.jsx("div",{className:Os.switchThumb})]}),zd=`.styles-module__checkboxContainer___joqZk {
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
  border: 1px solid rgba(26, 26, 26, 0.2);
  border-radius: 4px;
  width: 14px;
  height: 14px;
  background-color: #fff;
  transition: background-color 0.2s ease;
}
[data-agentation-theme=dark] .styles-module__checkboxContainer___joqZk {
  border-color: rgba(255, 255, 255, 0.2);
  background-color: #252525;
}
.styles-module__checkboxContainer___joqZk:has(.styles-module__checkboxInput___ECzzO:checked) {
  background-color: #1a1a1a;
}
[data-agentation-theme=dark] .styles-module__checkboxContainer___joqZk:has(.styles-module__checkboxInput___ECzzO:checked) {
  background-color: #fff;
}

.styles-module__checkboxInput___ECzzO {
  position: absolute;
  z-index: 1;
  inset: -1px;
  border-radius: inherit;
  opacity: 0;
  cursor: pointer;
}

.styles-module__checkboxCheck___fUXpr {
  color: #fafafa;
}
[data-agentation-theme=dark] .styles-module__checkboxCheck___fUXpr {
  color: #1a1a1a;
}

.styles-module__checkboxCheckPath___cDyh8 {
  stroke-dasharray: 9.29px;
  stroke-dashoffset: 9.29px;
  color: #fafafa;
  transition: stroke-dashoffset 0.1s ease;
}
[data-agentation-theme=dark] .styles-module__checkboxCheckPath___cDyh8 {
  color: #1a1a1a;
}
.styles-module__checkboxContainer___joqZk[data-checked] .styles-module__checkboxCheckPath___cDyh8 {
  transition-duration: 0.2s;
  stroke-dashoffset: 0;
}`,Go={checkboxContainer:"styles-module__checkboxContainer___joqZk",checkboxInput:"styles-module__checkboxInput___ECzzO",checkboxCheck:"styles-module__checkboxCheck___fUXpr",checkboxCheckPath:"styles-module__checkboxCheckPath___cDyh8"},Hd=({className:t="",checked:n,onChange:o,...s})=>e.jsxs("div",{className:`${Go.checkboxContainer} ${t}`,"data-checked":n?"":void 0,children:[e.jsx("input",{className:Go.checkboxInput,type:"checkbox",checked:n,onChange:o,...s}),e.jsx("svg",{className:Go.checkboxCheck,width:"14",height:"14",viewBox:"0 0 14 14",fill:"none",children:e.jsx("path",{className:Go.checkboxCheckPath,d:"M3.94 7L6.13 9.19L10.5 4.81",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"})})]}),Yd=`.styles-module__container___w8eAF {
  display: flex;
  align-items: center;
  height: 24px;
}

.styles-module__label___J5mxE {
  padding-inline: 8px 2px;
  line-height: 20px;
  font-size: 13px;
  letter-spacing: -0.15px;
  color: rgba(26, 26, 26, 0.5);
  -webkit-user-select: none;
  user-select: none;
  cursor: pointer;
}
[data-agentation-theme=dark] .styles-module__label___J5mxE {
  color: rgba(255, 255, 255, 0.5);
}`,ki={container:"styles-module__container___w8eAF",label:"styles-module__label___J5mxE"},ji=({className:t="",label:n,tooltip:o,checked:s,onChange:r,...i})=>{const a=l.useId();return e.jsxs("div",{className:`${ki.container} ${t}`,...i,children:[e.jsx(Hd,{id:a,onChange:r,checked:s}),e.jsx("label",{className:ki.label,htmlFor:a,children:n}),o&&e.jsx($n,{content:o})]})},Xd=`@keyframes styles-module__cycleTextIn___VBNTi {
  0% {
    opacity: 0;
    transform: translateY(-6px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}
@keyframes styles-module__scaleIn___QpQ8E {
  from {
    opacity: 0;
    transform: scale(0.85);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
@keyframes styles-module__mcpPulse___5Q3Jj {
  0% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--agentation-color-green) 50%, transparent);
  }
  70% {
    box-shadow: 0 0 0 6px color-mix(in srgb, var(--agentation-color-green) 0%, transparent);
  }
  100% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--agentation-color-green) 0%, transparent);
  }
}
@keyframes styles-module__mcpPulseError___VHxhx {
  0% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--agentation-color-red) 50%, transparent);
  }
  70% {
    box-shadow: 0 0 0 6px color-mix(in srgb, var(--agentation-color-red) 0%, transparent);
  }
  100% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--agentation-color-red) 0%, transparent);
  }
}
@keyframes styles-module__themeIconIn___qUWMV {
  0% {
    opacity: 0;
    transform: scale(0.8) rotate(-30deg);
  }
  100% {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
}
.styles-module__settingsPanel___qNkn- :where(button, a, input, select, textarea):focus-visible {
  outline: 2px solid var(--agentation-color-accent);
  outline-offset: 2px;
}
.styles-module__settingsPanel___qNkn- {
  position: absolute;
  right: 5px;
  bottom: calc(100% + 0.5rem);
  z-index: 1;
  overflow: hidden;
  background: #1c1c1c;
  border-radius: 16px;
  padding: 12px 0;
  width: 253px;
  max-width: calc(100vw - 20px);
  cursor: default;
  opacity: 1;
  box-shadow: 0 1px 8px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(0, 0, 0, 0.04);
  transition: background-color 0.25s ease, box-shadow 0.25s ease;
}
.styles-module__settingsPanel___qNkn-::before, .styles-module__settingsPanel___qNkn-::after {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  width: 16px;
  z-index: 2;
  pointer-events: none;
}
.styles-module__settingsPanel___qNkn-::before {
  left: 0;
  background: linear-gradient(to right, #1c1c1c 0%, transparent 100%);
}
.styles-module__settingsPanel___qNkn-::after {
  right: 0;
  background: linear-gradient(to left, #1c1c1c 0%, transparent 100%);
}
.styles-module__settingsPanel___qNkn- .styles-module__settingsHeader___Fn1DP,
.styles-module__settingsPanel___qNkn- .styles-module__settingsBrand___OoKlM,
.styles-module__settingsPanel___qNkn- .styles-module__settingsVersion___rXmL9,
.styles-module__settingsPanel___qNkn- .styles-module__settingsSection___n5V-4,
.styles-module__settingsPanel___qNkn- .styles-module__settingsLabel___VCVOQ,
.styles-module__settingsPanel___qNkn- .styles-module__cycleButton___XMBx3,
.styles-module__settingsPanel___qNkn- .styles-module__cycleDot___zgSXY,
.styles-module__settingsPanel___qNkn- .styles-module__dropdownButton___mKHe8,
.styles-module__settingsPanel___qNkn- .styles-module__sliderLabel___6K5v1,
.styles-module__settingsPanel___qNkn- .styles-module__slider___v5z-c,
.styles-module__settingsPanel___qNkn- .styles-module__themeToggle___3imlT {
  transition: background-color 0.25s ease, color 0.25s ease, border-color 0.25s ease;
}
.styles-module__settingsPanel___qNkn- {
  opacity: 0;
  transform: translateY(var(--panel-offset-y, 4px)) scale(0.98);
  transform-origin: var(--panel-origin, bottom right);
  filter: blur(2px);
  pointer-events: none;
  visibility: hidden;
  transition: opacity 120ms cubic-bezier(0.25, 0.46, 0.45, 0.94), transform 120ms cubic-bezier(0.25, 0.46, 0.45, 0.94), filter 120ms cubic-bezier(0.25, 0.46, 0.45, 0.94);
}
.styles-module__settingsPanel___qNkn-[data-panel-present=true] {
  visibility: visible;
}
.styles-module__settingsPanel___qNkn-[data-panel-open=true] {
  opacity: 1;
  transform: translateY(0) scale(1);
  filter: blur(0);
  pointer-events: auto;
  transition-duration: 160ms;
}
@media (prefers-reduced-motion: reduce) {
  .styles-module__settingsPanel___qNkn- {
    transition: none;
    transform: none;
    filter: none;
  }
}
.styles-module__settingsPanel___qNkn-.styles-module__below___Vpv-k {
  --panel-offset-y: -4px;
  --panel-origin: top right;
}
[data-agentation-theme=dark] .styles-module__settingsPanel___qNkn- {
  background: #1a1a1a;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.08);
}
[data-agentation-theme=dark] .styles-module__settingsPanel___qNkn- .styles-module__settingsLabel___VCVOQ {
  color: rgba(255, 255, 255, 0.6);
}
[data-agentation-theme=dark] .styles-module__settingsPanel___qNkn- .styles-module__settingsOption___JoyH- {
  color: rgba(255, 255, 255, 0.85);
}
[data-agentation-theme=dark] .styles-module__settingsPanel___qNkn- .styles-module__settingsOption___JoyH-:hover {
  background: rgba(255, 255, 255, 0.1);
}
[data-agentation-theme=dark] .styles-module__settingsPanel___qNkn- .styles-module__settingsOption___JoyH-.styles-module__selected___k1-Vq {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
}

.styles-module__settingsPanelContainer___5it-H {
  overflow: visible;
  position: relative;
  display: flex;
  padding: 0 16px;
}

.styles-module__settingsPage___BMn-3 {
  min-width: 100%;
  flex-basis: 0;
  flex-shrink: 0;
  transition: transform 0.2s ease, opacity 0.2s ease;
  transition-delay: 0s;
  opacity: 1;
}

.styles-module__settingsPage___BMn-3.styles-module__slideLeft___qUvW4 {
  transform: translateX(-24px);
  opacity: 0;
  pointer-events: none;
}

.styles-module__automationsPage___N7By0 {
  position: absolute;
  top: 0;
  left: 24px;
  width: 100%;
  height: 100%;
  padding: 0 16px 4px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  transition: transform 0.2s ease, opacity 0.2s ease;
  opacity: 0;
  pointer-events: none;
}

.styles-module__automationsPage___N7By0.styles-module__slideIn___uXDSu {
  transform: translateX(-24px);
  opacity: 1;
  pointer-events: auto;
}

.styles-module__settingsHeader___Fn1DP {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 24px;
}

.styles-module__settingsBrand___OoKlM {
  display: flex;
  align-items: center;
  font-size: 0.8125rem;
  font-weight: 500;
  letter-spacing: -0.0094em;
  color: #bbb;
  text-decoration: none;
}

.styles-module__settingsVersion___rXmL9 {
  font-size: 11px;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.4);
  margin-left: 6px;
  letter-spacing: -0.0094em;
}

.styles-module__themeToggle___3imlT {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-left: auto;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: rgba(255, 255, 255, 0.4);
  transition: background-color 0.15s ease, color 0.15s ease;
  cursor: pointer;
}
.styles-module__themeToggle___3imlT:hover {
  background: rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.8);
}
[data-agentation-theme=light] .styles-module__themeToggle___3imlT {
  color: rgba(0, 0, 0, 0.4);
}
[data-agentation-theme=light] .styles-module__themeToggle___3imlT:hover {
  background: rgba(0, 0, 0, 0.06);
  color: rgba(0, 0, 0, 0.7);
}

.styles-module__themeIconWrapper___pyaYa {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  width: 20px;
  height: 20px;
}

.styles-module__themeIcon___w7lAm {
  display: flex;
  align-items: center;
  justify-content: center;
  animation: styles-module__themeIconIn___qUWMV 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}

.styles-module__settingsSectionGrow___eZTRw {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.styles-module__settingsRow___y-tDE {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 24px;
}
.styles-module__settingsRow___y-tDE.styles-module__settingsRowMarginTop___uLpGb {
  margin-top: 8px;
}

.styles-module__settingsRowDisabled___ydl3Q .styles-module__settingsLabel___VCVOQ {
  color: rgba(255, 255, 255, 0.2);
}
[data-agentation-theme=light] .styles-module__settingsRowDisabled___ydl3Q .styles-module__settingsLabel___VCVOQ {
  color: rgba(0, 0, 0, 0.2);
}

.styles-module__settingsLabel___VCVOQ {
  display: flex;
  align-items: center;
  column-gap: 2px;
  line-height: 20px;
  font-size: 13px;
  font-weight: 400;
  letter-spacing: -0.15px;
  color: rgba(255, 255, 255, 0.5);
}
[data-agentation-theme=light] .styles-module__settingsLabel___VCVOQ {
  color: rgba(0, 0, 0, 0.5);
}

.styles-module__cycleButton___XMBx3 {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0;
  border: none;
  background: transparent;
  font-size: 0.8125rem;
  font-weight: 500;
  color: #fff;
  cursor: pointer;
  letter-spacing: -0.0094em;
}
[data-agentation-theme=light] .styles-module__cycleButton___XMBx3 {
  color: rgba(0, 0, 0, 0.85);
}
.styles-module__cycleButton___XMBx3:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.styles-module__cycleButtonText___mbbnD {
  display: inline-block;
  animation: styles-module__cycleTextIn___VBNTi 0.2s ease-out;
}

.styles-module__cycleDots___ehp6i {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.styles-module__cycleDot___zgSXY {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.3);
  transform: scale(0.667);
  transition: background-color 0.25s ease-out, transform 0.25s ease-out;
}
.styles-module__cycleDot___zgSXY.styles-module__active___dpAhM {
  background: #fff;
  transform: scale(1);
}
[data-agentation-theme=light] .styles-module__cycleDot___zgSXY {
  background: rgba(0, 0, 0, 0.2);
}
[data-agentation-theme=light] .styles-module__cycleDot___zgSXY.styles-module__active___dpAhM {
  background: rgba(0, 0, 0, 0.7);
}

.styles-module__colorOptions___pbxZx {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 6px;
  height: 26px;
}

.styles-module__colorOption___Co955 {
  padding: 0;
  position: relative;
  border-radius: 50%;
  width: 20px;
  height: 20px;
  background-color: #fff;
  cursor: pointer;
}
[data-agentation-theme=dark] .styles-module__colorOption___Co955 {
  background-color: #1a1a1a;
}
.styles-module__colorOption___Co955::before, .styles-module__colorOption___Co955::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background-color: var(--swatch);
  transition: opacity 0.2s, transform 0.2s;
}
@supports (color: color(display-p3 0 0 0)) {
  .styles-module__colorOption___Co955::before, .styles-module__colorOption___Co955::after {
    --color: var(--swatch-p3);
  }
}
.styles-module__colorOption___Co955::after {
  z-index: -1;
  transform: scale(1.2);
  opacity: 0;
}
.styles-module__colorOption___Co955.styles-module__selected___k1-Vq::before {
  transform: scale(0.8);
}
.styles-module__colorOption___Co955.styles-module__selected___k1-Vq::after {
  opacity: 1;
}

.styles-module__settingsNavLink___uYIwM {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 24px;
  padding: 0;
  border: none;
  background: transparent;
  font-family: inherit;
  line-height: 20px;
  font-size: 13px;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.5);
  transition: color 0.15s ease;
  cursor: pointer;
}
.styles-module__settingsNavLink___uYIwM:hover {
  color: rgba(255, 255, 255, 0.9);
}
.styles-module__settingsNavLink___uYIwM svg {
  color: rgba(255, 255, 255, 0.4);
  transition: color 0.15s ease;
}
.styles-module__settingsNavLink___uYIwM:hover svg {
  color: #fff;
}
[data-agentation-theme=light] .styles-module__settingsNavLink___uYIwM {
  color: rgba(0, 0, 0, 0.5);
}
[data-agentation-theme=light] .styles-module__settingsNavLink___uYIwM:hover {
  color: rgba(0, 0, 0, 0.8);
}
[data-agentation-theme=light] .styles-module__settingsNavLink___uYIwM svg {
  color: rgba(0, 0, 0, 0.25);
}
[data-agentation-theme=light] .styles-module__settingsNavLink___uYIwM:hover svg {
  color: rgba(0, 0, 0, 0.8);
}

.styles-module__settingsNavLinkRight___XBUzC {
  display: flex;
  align-items: center;
  gap: 6px;
}

.styles-module__settingsBackButton___fflll {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  border: none;
  background: transparent;
  font-family: inherit;
  line-height: 20px;
  font-size: 13px;
  font-weight: 500;
  letter-spacing: -0.15px;
  color: #fff;
  cursor: pointer;
  transition: transform 0.12s cubic-bezier(0.32, 0.72, 0, 1);
}
.styles-module__settingsBackButton___fflll svg {
  opacity: 0.4;
  flex-shrink: 0;
  transition: opacity 0.15s ease, transform 0.18s cubic-bezier(0.32, 0.72, 0, 1);
}
.styles-module__settingsBackButton___fflll:hover svg {
  opacity: 1;
}
[data-agentation-theme=light] .styles-module__settingsBackButton___fflll {
  color: rgba(0, 0, 0, 0.85);
  border-bottom-color: rgba(0, 0, 0, 0.08);
}

.styles-module__automationHeader___Avra9 {
  display: flex;
  align-items: center;
  gap: 0.125rem;
  font-size: 0.8125rem;
  font-weight: 400;
  color: #fff;
}
[data-agentation-theme=light] .styles-module__automationHeader___Avra9 {
  color: rgba(0, 0, 0, 0.85);
}

.styles-module__automationDescription___vFTmJ {
  font-size: 0.6875rem;
  font-weight: 300;
  color: rgba(255, 255, 255, 0.5);
  margin-top: 2px;
  line-height: 14px;
}
[data-agentation-theme=light] .styles-module__automationDescription___vFTmJ {
  color: rgba(0, 0, 0, 0.5);
}

.styles-module__learnMoreLink___cG7OI {
  color: rgba(255, 255, 255, 0.8);
  text-decoration-line: underline;
  text-decoration-style: dotted;
  text-decoration-color: rgba(255, 255, 255, 0.2);
  text-underline-offset: 2px;
  transition: color 0.15s ease;
}
.styles-module__learnMoreLink___cG7OI:hover {
  color: #fff;
}
[data-agentation-theme=light] .styles-module__learnMoreLink___cG7OI {
  color: rgba(0, 0, 0, 0.6);
  text-decoration-color: rgba(0, 0, 0, 0.2);
}
[data-agentation-theme=light] .styles-module__learnMoreLink___cG7OI:hover {
  color: rgba(0, 0, 0, 0.85);
}

.styles-module__autoSendContainer___VpkXk {
  display: flex;
  align-items: center;
}

.styles-module__autoSendLabel___ngNdC {
  padding-inline-end: 8px;
  font-size: 11px;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.4);
  transition: color 0.15s, opacity 0.15s;
  cursor: pointer;
}
.styles-module__autoSendLabel___ngNdC.styles-module__active___dpAhM {
  color: #66b8ff;
  color: color(display-p3 0.4 0.72 1);
}
[data-agentation-theme=light] .styles-module__autoSendLabel___ngNdC {
  color: rgba(0, 0, 0, 0.4);
}
[data-agentation-theme=light] .styles-module__autoSendLabel___ngNdC.styles-module__active___dpAhM {
  color: var(--agentation-color-blue);
}
.styles-module__autoSendLabel___ngNdC.styles-module__disabled___9AZYS {
  opacity: 0.3;
  cursor: not-allowed;
}

.styles-module__mcpStatusDot___8AMxP {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.styles-module__mcpStatusDot___8AMxP.styles-module__connecting___QEO1r {
  background-color: var(--agentation-color-yellow);
  animation: styles-module__mcpPulse___5Q3Jj 1.5s infinite;
}
.styles-module__mcpStatusDot___8AMxP.styles-module__connected___WyFkx {
  background-color: var(--agentation-color-green);
  animation: styles-module__mcpPulse___5Q3Jj 2.5s ease-in-out infinite;
}
.styles-module__mcpStatusDot___8AMxP.styles-module__disconnected___mvmvQ {
  background-color: var(--agentation-color-red);
  animation: styles-module__mcpPulseError___VHxhx 2s infinite;
}

.styles-module__mcpNavIndicator___auBHI {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.styles-module__mcpNavIndicator___auBHI.styles-module__connected___WyFkx {
  background-color: var(--agentation-color-green);
  animation: styles-module__mcpPulse___5Q3Jj 2.5s ease-in-out infinite;
}
.styles-module__mcpNavIndicator___auBHI.styles-module__connecting___QEO1r {
  background-color: var(--agentation-color-yellow);
  animation: styles-module__mcpPulse___5Q3Jj 1.5s ease-in-out infinite;
}

.styles-module__webhookUrlInput___WDDDC {
  display: block;
  width: 100%;
  flex: 1;
  min-height: 60px;
  box-sizing: border-box;
  margin-top: 11px;
  padding: 8px 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.03);
  font-family: inherit;
  font-size: 0.75rem;
  font-weight: 400;
  color: #fff;
  outline: none;
  resize: none;
  user-select: text;
  transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}
.styles-module__webhookUrlInput___WDDDC::placeholder {
  color: rgba(255, 255, 255, 0.3);
}
.styles-module__webhookUrlInput___WDDDC:focus {
  border-color: rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.08);
}
[data-agentation-theme=light] .styles-module__webhookUrlInput___WDDDC {
  border-color: rgba(0, 0, 0, 0.1);
  background: rgba(0, 0, 0, 0.03);
  color: rgba(0, 0, 0, 0.85);
}
[data-agentation-theme=light] .styles-module__webhookUrlInput___WDDDC::placeholder {
  color: rgba(0, 0, 0, 0.3);
}
[data-agentation-theme=light] .styles-module__webhookUrlInput___WDDDC:focus {
  border-color: rgba(0, 0, 0, 0.25);
  background: rgba(0, 0, 0, 0.05);
}

[data-agentation-theme=light] .styles-module__settingsPanel___qNkn- {
  background: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08), 0 4px 16px rgba(0, 0, 0, 0.06), 0 0 0 1px rgba(0, 0, 0, 0.04);
}
[data-agentation-theme=light] .styles-module__settingsPanel___qNkn-::before {
  background: linear-gradient(to right, #fff 0%, transparent 100%);
}
[data-agentation-theme=light] .styles-module__settingsPanel___qNkn-::after {
  background: linear-gradient(to left, #fff 0%, transparent 100%);
}
[data-agentation-theme=light] .styles-module__settingsPanel___qNkn- .styles-module__settingsHeader___Fn1DP {
  border-bottom-color: rgba(0, 0, 0, 0.08);
}
[data-agentation-theme=light] .styles-module__settingsPanel___qNkn- .styles-module__settingsBrand___OoKlM {
  color: #333;
}
[data-agentation-theme=light] .styles-module__settingsPanel___qNkn- .styles-module__settingsVersion___rXmL9 {
  color: rgba(0, 0, 0, 0.4);
}
[data-agentation-theme=light] .styles-module__settingsPanel___qNkn- .styles-module__settingsSection___n5V-4 {
  border-top-color: rgba(0, 0, 0, 0.08);
}
[data-agentation-theme=light] .styles-module__settingsPanel___qNkn- .styles-module__settingsLabel___VCVOQ {
  color: rgba(0, 0, 0, 0.5);
}
[data-agentation-theme=light] .styles-module__settingsPanel___qNkn- .styles-module__cycleButton___XMBx3 {
  color: rgba(0, 0, 0, 0.85);
}
[data-agentation-theme=light] .styles-module__settingsPanel___qNkn- .styles-module__cycleDot___zgSXY {
  background: rgba(0, 0, 0, 0.2);
}
[data-agentation-theme=light] .styles-module__settingsPanel___qNkn- .styles-module__cycleDot___zgSXY.styles-module__active___dpAhM {
  background: rgba(0, 0, 0, 0.7);
}
[data-agentation-theme=light] .styles-module__settingsPanel___qNkn- .styles-module__dropdownButton___mKHe8 {
  color: rgba(0, 0, 0, 0.85);
}
[data-agentation-theme=light] .styles-module__settingsPanel___qNkn- .styles-module__dropdownButton___mKHe8:hover {
  background: rgba(0, 0, 0, 0.05);
}

.styles-module__checkboxField___ZrSqv:not(:first-child) {
  margin-top: 8px;
}

.styles-module__divider___h6Yux {
  margin-block: 8px;
  width: 100%;
  height: 1px;
  background-color: rgba(26, 26, 26, 0.07);
}
[data-agentation-theme=dark] .styles-module__divider___h6Yux {
  background-color: rgba(255, 255, 255, 0.07);
}`,q={settingsPanel:"styles-module__settingsPanel___qNkn-",settingsHeader:"styles-module__settingsHeader___Fn1DP",settingsBrand:"styles-module__settingsBrand___OoKlM",settingsVersion:"styles-module__settingsVersion___rXmL9",settingsSection:"styles-module__settingsSection___n5V-4",settingsLabel:"styles-module__settingsLabel___VCVOQ",cycleButton:"styles-module__cycleButton___XMBx3",cycleDot:"styles-module__cycleDot___zgSXY",dropdownButton:"styles-module__dropdownButton___mKHe8",sliderLabel:"styles-module__sliderLabel___6K5v1",slider:"styles-module__slider___v5z-c",themeToggle:"styles-module__themeToggle___3imlT",below:"styles-module__below___Vpv-k",settingsOption:"styles-module__settingsOption___JoyH-",selected:"styles-module__selected___k1-Vq",settingsPanelContainer:"styles-module__settingsPanelContainer___5it-H",settingsPage:"styles-module__settingsPage___BMn-3",slideLeft:"styles-module__slideLeft___qUvW4",automationsPage:"styles-module__automationsPage___N7By0",slideIn:"styles-module__slideIn___uXDSu",themeIconWrapper:"styles-module__themeIconWrapper___pyaYa",themeIcon:"styles-module__themeIcon___w7lAm",themeIconIn:"styles-module__themeIconIn___qUWMV",settingsSectionGrow:"styles-module__settingsSectionGrow___eZTRw",settingsRow:"styles-module__settingsRow___y-tDE",settingsRowMarginTop:"styles-module__settingsRowMarginTop___uLpGb",settingsRowDisabled:"styles-module__settingsRowDisabled___ydl3Q",cycleButtonText:"styles-module__cycleButtonText___mbbnD",cycleTextIn:"styles-module__cycleTextIn___VBNTi",cycleDots:"styles-module__cycleDots___ehp6i",active:"styles-module__active___dpAhM",colorOptions:"styles-module__colorOptions___pbxZx",colorOption:"styles-module__colorOption___Co955",settingsNavLink:"styles-module__settingsNavLink___uYIwM",settingsNavLinkRight:"styles-module__settingsNavLinkRight___XBUzC",settingsBackButton:"styles-module__settingsBackButton___fflll",automationHeader:"styles-module__automationHeader___Avra9",automationDescription:"styles-module__automationDescription___vFTmJ",learnMoreLink:"styles-module__learnMoreLink___cG7OI",autoSendContainer:"styles-module__autoSendContainer___VpkXk",autoSendLabel:"styles-module__autoSendLabel___ngNdC",disabled:"styles-module__disabled___9AZYS",mcpStatusDot:"styles-module__mcpStatusDot___8AMxP",connecting:"styles-module__connecting___QEO1r",mcpPulse:"styles-module__mcpPulse___5Q3Jj",connected:"styles-module__connected___WyFkx",disconnected:"styles-module__disconnected___mvmvQ",mcpPulseError:"styles-module__mcpPulseError___VHxhx",mcpNavIndicator:"styles-module__mcpNavIndicator___auBHI",webhookUrlInput:"styles-module__webhookUrlInput___WDDDC",checkboxField:"styles-module__checkboxField___ZrSqv",divider:"styles-module__divider___h6Yux",scaleIn:"styles-module__scaleIn___QpQ8E"},Ud=l.memo(function({settings:n,onSettingsChange:o,isDarkMode:s,onToggleTheme:r,isDevMode:i,connectionStatus:a,endpoint:h,onExited:d,isOpen:y,toolbarNearBottom:p,settingsPage:f,onSettingsPageChange:b,onHideToolbar:R}){const{ref:v}=Fi(y,{keepMounted:!0,onExited:d}),D=l.useRef(null),w=l.useRef(null),N=l.useRef(!1);l.useLayoutEffect(()=>{!y||!N.current||(N.current=!1,(f==="automations"?w:D).current?.focus())},[y,f]);const G=s?"Switch to light mode":"Switch to dark mode";return e.jsx("div",{className:`${q.settingsPanel} ${p?q.below:""}`,style:p?{bottom:"auto",top:"calc(100% + 0.5rem)"}:void 0,"data-agentation-settings-panel":!0,ref:M=>{v.current=M,M?.toggleAttribute("inert",!y)},role:"group","aria-label":"Feedback settings","aria-hidden":!y,children:e.jsxs("div",{className:q.settingsPanelContainer,children:[e.jsxs("div",{className:`${q.settingsPage} ${f==="automations"?q.slideLeft:""}`,ref:M=>{M?.toggleAttribute("inert",f!=="main")},"aria-hidden":f!=="main",children:[e.jsxs("div",{className:q.settingsHeader,children:[e.jsx("a",{className:q.settingsBrand,href:"https://agentation.com",target:"_blank",rel:"noopener noreferrer","aria-label":"Agentation",children:"Agentation"}),e.jsxs("p",{className:q.settingsVersion,children:["v","3.1.2"]}),e.jsx("button",{className:q.themeToggle,onClick:r,title:G,"aria-label":G,children:e.jsx("span",{className:q.themeIconWrapper,children:e.jsx("span",{className:q.themeIcon,children:s?e.jsx(ia,{size:20}):e.jsx(la,{size:20})},s?"sun":"moon")})})]}),e.jsx("div",{className:q.divider}),e.jsxs("div",{className:q.settingsSection,children:[e.jsxs("div",{className:q.settingsRow,children:[e.jsxs("div",{className:q.settingsLabel,children:["Output Detail",e.jsx($n,{content:"Controls how much detail is included in the copied output"})]}),e.jsxs("button",{className:q.cycleButton,onClick:()=>{const A=(_o.findIndex(Me=>Me.value===n.outputDetail)+1)%_o.length;o({outputDetail:_o[A].value})},children:[e.jsx("span",{className:q.cycleButtonText,children:_o.find(M=>M.value===n.outputDetail)?.label},n.outputDetail),e.jsx("span",{className:q.cycleDots,children:_o.map(M=>e.jsx("span",{className:`${q.cycleDot} ${n.outputDetail===M.value?q.active:""}`},M.value))})]})]}),e.jsxs("div",{className:`${q.settingsRow} ${q.settingsRowMarginTop} ${i?"":q.settingsRowDisabled}`,children:[e.jsxs("div",{className:q.settingsLabel,children:["React Components",e.jsx($n,{content:i?"Include React component names in annotations":"Disabled — production builds minify component names, making detection unreliable. Use in development mode."})]}),e.jsx(Fs,{"aria-label":"React Components",checked:i&&n.reactEnabled,onChange:M=>o({reactEnabled:M.target.checked}),disabled:!i})]}),e.jsxs("div",{className:`${q.settingsRow} ${q.settingsRowMarginTop}`,children:[e.jsxs("div",{className:q.settingsLabel,children:["Hide Until Restart",e.jsx($n,{content:"Hides the toolbar until you open a new tab"})]}),e.jsx(Fs,{"aria-label":"Hide Until Restart",checked:!1,onChange:M=>{M.target.checked&&R()}})]})]}),e.jsx("div",{className:q.divider}),e.jsxs("div",{className:q.settingsSection,children:[e.jsx("div",{className:`${q.settingsLabel} ${q.settingsLabelMarker}`,children:"Marker Color"}),e.jsx("div",{className:q.colorOptions,children:fo.map(M=>e.jsx("button",{className:`${q.colorOption} ${n.annotationColorId===M.id?q.selected:""}`,style:{"--swatch":M.srgb,"--swatch-p3":M.p3},onClick:()=>o({annotationColorId:M.id}),title:M.label,"aria-label":M.label,type:"button"},M.id))})]}),e.jsx("div",{className:q.divider}),e.jsxs("div",{className:q.settingsSection,children:[e.jsx(ji,{className:"checkbox-field",label:"Clear on copy/send",checked:n.autoClearAfterCopy,onChange:M=>o({autoClearAfterCopy:M.target.checked}),tooltip:"Automatically clear annotations after copying"}),e.jsx(ji,{className:q.checkboxField,label:"Block page interactions",checked:n.blockInteractions,onChange:M=>o({blockInteractions:M.target.checked})})]}),e.jsx("div",{className:q.divider}),e.jsxs("button",{className:q.settingsNavLink,ref:D,onClick:M=>{N.current=M.detail===0,M.currentTarget.blur(),b("automations")},children:[e.jsx("span",{children:"Manage MCP & Webhooks"}),e.jsxs("span",{className:q.settingsNavLinkRight,children:[h&&a!=="disconnected"&&e.jsx("span",{className:`${q.mcpNavIndicator} ${q[a]}`}),e.jsx("svg",{width:"16",height:"16",viewBox:"0 0 16 16",fill:"none",xmlns:"http://www.w3.org/2000/svg",children:e.jsx("path",{d:"M7.5 12.5L12 8L7.5 3.5",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"})})]})]})]}),e.jsxs("div",{className:`${q.settingsPage} ${q.automationsPage} ${f==="automations"?q.slideIn:""}`,ref:M=>{M?.toggleAttribute("inert",f!=="automations")},"aria-hidden":f!=="automations",children:[e.jsxs("button",{className:q.settingsBackButton,ref:w,"aria-label":"Back to settings",onClick:M=>{N.current=M.detail===0,M.currentTarget.blur(),b("main")},children:[e.jsx(ca,{size:16}),e.jsx("span",{children:"Manage MCP & Webhooks"})]}),e.jsx("div",{className:q.divider}),e.jsxs("div",{className:q.settingsSection,children:[e.jsxs("div",{className:q.settingsRow,children:[e.jsxs("span",{className:q.automationHeader,children:["MCP Connection",e.jsx($n,{content:"Connect via Model Context Protocol to let AI agents like Claude Code receive annotations in real-time."})]}),h&&e.jsx("div",{className:`${q.mcpStatusDot} ${q[a]}`,title:a==="connected"?"Connected":a==="connecting"?"Connecting...":"Disconnected"})]}),e.jsxs("p",{className:q.automationDescription,style:{paddingBottom:6},children:["MCP connection allows agents to receive and act on annotations."," ",e.jsx("a",{href:"https://agentation.com/mcp",target:"_blank",rel:"noopener noreferrer",className:q.learnMoreLink,children:"Learn more"})]})]}),e.jsx("div",{className:q.divider}),e.jsxs("div",{className:`${q.settingsSection} ${q.settingsSectionGrow}`,children:[e.jsxs("div",{className:q.settingsRow,children:[e.jsxs("span",{className:q.automationHeader,children:["Webhooks",e.jsx($n,{content:"Send annotation data to any URL endpoint when annotations change. Useful for custom integrations."})]}),e.jsxs("div",{className:q.autoSendContainer,children:[e.jsx("label",{htmlFor:"agentation-auto-send",className:`${q.autoSendLabel} ${n.webhooksEnabled?q.active:""} ${n.webhookUrl?"":q.disabled}`,children:"Auto-Send"}),e.jsx(Fs,{id:"agentation-auto-send",checked:n.webhooksEnabled,onChange:M=>o({webhooksEnabled:M.target.checked}),disabled:!n.webhookUrl})]})]}),e.jsx("p",{className:q.automationDescription,children:"The webhook URL will receive live annotation changes and annotation data."}),e.jsx("textarea",{className:q.webhookUrlInput,placeholder:"Webhook URL","aria-label":"Webhook URL",value:n.webhookUrl,onKeyDown:M=>M.stopPropagation(),onChange:M=>o({webhookUrl:M.target.value})})]})]})]})})});function Qd({x:t,y:n,elementName:o,reactComponents:s}){const r=l.useRef(null);return l.useLayoutEffect(()=>{const i=r.current;if(!i)return;const a=()=>{const h=i.offsetWidth,d=i.offsetHeight;i.style.left=`${Math.max(8,Math.min(t,window.innerWidth-h-8))}px`;const y=n-d-8;i.style.top=`${Math.max(8,Math.min(y,window.innerHeight-d-8))}px`};return a(),window.addEventListener("resize",a),()=>window.removeEventListener("resize",a)},[t,n,o,s]),e.jsxs("div",{ref:r,className:`${L.hoverTooltip} ${L.enter}`,children:[s&&e.jsx("div",{className:L.hoverReactPath,children:s}),e.jsx("div",{className:L.hoverElementName,children:o})]})}var qd=`@charset "UTF-8";
/* Reset box-model and set borders */
/* ============================================ */
*,
::before,
::after {
  border-width: 0;
  border-style: solid;
  box-sizing: border-box;
}

/* Document */
/* ============================================ */
/**
 * 1. Correct line height in all browsers.
 * 2. Prevent adjustments of font size after orientation changes in iOS.
 * 3. Remove gray overlay on links for iOS.
 * 4. Render kerning consistently in all browsers.
 * 5. Correct font smoothing for macOS.
 */
:host {
  /* Inherited properties cross the shadow boundary, so a host page's
     text-transform, letter-spacing or font would otherwise restyle the UI. */
  font: 400 16px/1.5 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-variant: normal;
  color: initial;
  letter-spacing: normal;
  word-spacing: normal;
  text-transform: none;
  text-align: start;
  text-indent: 0;
  text-shadow: none;
  white-space: normal;
  direction: ltr;
  writing-mode: horizontal-tb;
  hyphens: manual;
  word-break: normal;
  overflow-wrap: normal;
  tab-size: 8;
  list-style: none;
  quotes: initial;
  caret-color: auto;
  user-select: auto;
  -webkit-text-fill-color: initial;
  -webkit-text-stroke: 0;
  text-rendering: auto;
  -webkit-text-size-adjust: 100%; /* 2 */
  -webkit-tap-highlight-color: transparent; /* 3 */
  font-feature-settings: "kern"; /* 4 */
  -webkit-font-feature-settings: "kern"; /* 5 */
  -moz-font-feature-settings: "kern"; /* 5 */
  -webkit-font-smoothing: antialiased; /* 5 */
  -moz-osx-font-smoothing: grayscale; /* 5 */
}

/* Vertical rhythm */
/* ============================================ */
p,
table,
blockquote,
address,
pre,
iframe,
form,
figure,
dl {
  margin: 0;
}

/* Headings */
/* ============================================ */
h1,
h2,
h3,
h4,
h5,
h6 {
  margin: 0;
  font-size: inherit;
  font-weight: inherit;
}

/* Lists (enumeration) */
/* ============================================ */
ul,
ol,
menu {
  list-style: none;
  margin: 0;
  padding: 0;
}

/* Lists (definition) */
/* ============================================ */
dd {
  margin-left: 0;
}

/* Grouping content */
/* ============================================ */
/**
 * 1. Add the correct box sizing in Firefox.
 * 2. Show the overflow in Edge and IE.
 */
hr {
  clear: both;
  margin: 0;
  border-top-width: 1px;
  height: 0; /* 1 */
  box-sizing: content-box; /* 1 */
  overflow: visible; /* 2 */
  color: inherit;
}

/**
 * 1. Correct the inheritance and scaling of font size in all browsers.
 * 2. Correct the odd \`em\` font sizing in all browsers.
 * 3. Wrap lines by default instead of overflow.
 */
pre {
  font-family: inherit; /* 1 */
  font-size: inherit; /* 2 */
  white-space: pre-line; /* 3 */
}

address {
  font-style: inherit;
}

/* Text-level semantics */
/* ============================================ */
/**
 * Remove the gray background on active links in IE 10.
 */
a {
  background-color: transparent;
  text-decoration: none;
  color: inherit;
}

/**
 * 1. Remove the bottom border in Chrome 57-
 * 2. Add the correct text decoration in Chrome, Edge, IE, Opera, and Safari.
 */
abbr[title] {
  border-bottom: none; /* 1 */
  text-decoration: none; /* 2 */
}

/**
 * Add the correct font weight in Chrome, Edge, and Safari.
 */
b,
strong {
  font-weight: bolder;
}

/**
 * 1. Correct the inheritance and scaling of font size in all browsers.
 * 2. Correct the odd \`em\` font sizing in all browsers.
 */
code,
kbd,
samp {
  font-family: "Menlo", "Monaco", "Consolas", "Courier New", monospace; /* 1 */
  font-size: inherit; /* 2 */
}

/**
 * Add the correct font size in all browsers.
 */
small {
  font-size: 80%;
}

/**
 * Prevent \`sub\` and \`sup\` elements from affecting the line height in all browsers.
 */
sub,
sup {
  position: relative;
  vertical-align: baseline;
  line-height: 0;
  font-size: 75%;
}

sub {
  bottom: -0.25em;
}

sup {
  top: -0.5em;
}

/* Replaced content */
/* ============================================ */
/**
 * Prevent vertical alignment issues.
 */
svg,
img,
embed,
object,
iframe {
  vertical-align: bottom;
}

/*
 * 1. Remove image default bottom space.
 * 2. Prevent image from overflowing the container.
 */
img {
  display: block;
  max-width: 100%;
}

/**
 * Prevent alignment issues on Safari.
 */
@supports (background: -webkit-named-image(i)) {
  svg {
    will-change: transform;
  }
}
/* Forms */
/* ============================================ */
/**
 * Reset form fields to make them styleable.
 * 1. Make form elements stylable across systems iOS especially.
 * 2. Inherit text-transform from parent.
 */
button,
input,
optgroup,
select,
textarea {
  -webkit-appearance: none; /* 1 */
  appearance: none;
  border-radius: 0;
  margin: 0;
  padding: 0;
  background: transparent;
  vertical-align: middle;
  text-align: inherit;
  text-transform: inherit; /* 2 */
  font: inherit;
  color: inherit;
}

/**
 * Correct cursors for clickable elements.
 */
button,
[type=button],
[type=reset],
[type=submit] {
  cursor: pointer;
}

button:disabled,
[type=button]:disabled,
[type=reset]:disabled,
[type=submit]:disabled {
  cursor: default;
}

/**
 * Clickable labels and selects.
 */
select,
label {
  cursor: pointer;
}

/**
 * Improve outlines for Firefox and unify style with input elements & buttons.
 */
:-moz-focusring {
  outline: auto;
}

select:disabled {
  opacity: inherit;
}

/**
 * 1. Remove padding.
 */
option {
  padding: 0; /* 1 */
}

/**
 * Reset to invisible
 */
fieldset {
  margin: 0;
  padding: 0;
  min-width: 0;
}

legend {
  display: contents;
  padding: 0;
}

/**
 * Add the correct vertical alignment in Chrome, Firefox, and Opera.
 */
progress {
  vertical-align: baseline;
}

/**
 * Remove the default vertical scrollbar in IE 10+.
 */
textarea {
  overflow: auto;
}

/**
 * Remove increment and decrement buttons in Chrome.
 */
[type=number]::-webkit-inner-spin-button,
[type=number]::-webkit-outer-spin-button {
  -webkit-appearance: none;
}

/**
 * Correct the outline style in Safari.
 */
[type=search] {
  outline-offset: -2px;
}

/**
 * Remove the inner padding in Chrome and Safari on macOS.
 */
[type=search]::-webkit-search-decoration {
  -webkit-appearance: none;
}

/*
 * Remove the ‘X’ from Chrome and Safari.
 */
[type=search]::-webkit-search-decoration,
[type=search]::-webkit-search-cancel-button,
[type=search]::-webkit-search-results-button,
[type=search]::-webkit-search-results-decoration {
  display: none;
}

/**
 * 1. Hide file input completely.
 * 2. Remove selected file text.
 * 3. Set cursor to pointer for all browsers.
 */
[type=file] {
  opacity: 0; /* 1 */
  font-size: 0; /* 2 */
  cursor: pointer; /* 3 */
}

/**
	* Fix appearance for Firefox
	*/
[type=number] {
  -moz-appearance: textfield;
}

/**
 * Set cursor to pointer for all browsers.
 */
[type=range] {
  cursor: pointer;
}

/**
 * Reset slider thumbs to make them styleable.
 */
[type=range]::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
}

[type=range]::-moz-range-thumb {
  -moz-appearance: none;
  appearance: none;
  border-width: 0;
  border-radius: 0;
  background-color: transparent;
}

/* Interactive */
/* ============================================ */
/*
 * Add the correct display in Edge, IE 10+, and Firefox.
 */
details {
  display: block;
}

/*
 * Add the correct display in all browsers.
 */
summary {
  display: list-item;
}

/*
 * Remove outline for editable content.
 */
[contenteditable]:focus {
  outline: auto;
}

/* Tables */
/* ============================================ */
/**
1. Correct table border color inheritance in all Chrome and Safari.
*/
table {
  border-color: inherit; /* 1 */
  border-collapse: collapse;
}

caption {
  text-align: left;
}

td,
th {
  vertical-align: top;
  padding: 0;
}

th {
  text-align: left;
  font-weight: inherit;
}

/* Misc */
/* ============================================ */
/*
 * Make placeholder style consistent across all browsers.
 */
::placeholder {
  color: #999;
  opacity: 1;
}

/*
 * Hide focus outline but keep it visible for Windows High Contrast Mode.
 */
:focus {
  outline-style: solid;
  outline-color: transparent;
}

/*
 * Hide input arrow when used with datalist.
 */
::-webkit-calendar-picker-indicator {
  display: none !important;
}`,Gd=[qd,ha,Bi,zd,Rc,ua,os,Fd,Pd,Yd,Xd,Wd].join(`
`);function Vo(t,n="filtered",o){const{name:s,path:r}=zn(t,o);if(n==="off")return{name:s,elementName:s,path:r,reactComponents:null};const i=vd(t,{mode:n});return{name:i.path?`${i.path} ${s}`:s,elementName:s,path:r,reactComponents:i.path}}var Si=!1,Ws={outputDetail:"standard",autoClearAfterCopy:!1,annotationColorId:"blue",blockInteractions:!0,reactEnabled:!0,markerClickBehavior:"edit",webhookUrl:"",webhooksEnabled:!0},Ci=t=>{if(!t||!t.trim())return!1;try{const n=new URL(t.trim());return n.protocol==="http:"||n.protocol==="https:"}catch{return!1}},un=t=>t.metaKey||t.ctrlKey,fo=[{id:"indigo",label:"Indigo",srgb:"#6155F5",p3:"color(display-p3 0.38 0.33 0.96)"},{id:"blue",label:"Blue",srgb:"#0088FF",p3:"color(display-p3 0.00 0.53 1.00)"},{id:"cyan",label:"Cyan",srgb:"#00C3D0",p3:"color(display-p3 0.00 0.76 0.82)"},{id:"green",label:"Green",srgb:"#34C759",p3:"color(display-p3 0.20 0.78 0.35)"},{id:"yellow",label:"Yellow",srgb:"#FFCC00",p3:"color(display-p3 1.00 0.80 0.00)"},{id:"orange",label:"Orange",srgb:"#FF8D28",p3:"color(display-p3 1.00 0.55 0.16)"},{id:"red",label:"Red",srgb:"#FF383C",p3:"color(display-p3 1.00 0.22 0.24)"}],Vd=[...fo.map(t=>`
    [data-agentation-accent="${t.id}"] {
      --agentation-color-accent: ${t.srgb};
    }
    @supports (color: color(display-p3 0 0 0)) {
      [data-agentation-accent="${t.id}"] {
        --agentation-color-accent: ${t.p3};
      }
    }
  `),`:host {
    ${fo.map(t=>`--agentation-color-${t.id}: ${t.srgb};`).join(`
`)}
  }`,`@supports (color: color(display-p3 0 0 0)) {
    :host {
      ${fo.map(t=>`--agentation-color-${t.id}: ${t.p3};`).join(`
`)}
    }
  }`].join("");function zs(t){let n=t;for(let s=$t(n.ownerDocument);s;s=$t(n.ownerDocument))n=s;let o=n;for(;o&&o!==document.body;){const r=window.getComputedStyle(o).position;if(r==="fixed"||r==="sticky")return!0;o=o.parentElement}return!1}function uo(t){return t.kind!=="placement"&&t.kind!=="rearrange"&&t.status!=="resolved"&&t.status!=="dismissed"}function Ko(t){const n=Gs(t),o=n.found?n:Ld(t);if(o.found&&o.source)return Nd(o.source,"path")}function Kd(t={}){const n=Ul(t.useHashLocation??!1),o=l.useState(!1),s=Gl(t.portalContainer);return s?Vs.createPortal(l.createElement(Jd,{...t,key:t.useHashLocation?n:void 0,pathname:n,activeState:o,portalHost:s}),s):null}function Jd({pathname:t,activeState:n,portalHost:o,useHashLocation:s=!1,appName:r,enableKeyboardShortcuts:i=!0,identifyingAttributes:a=Js,copyFormat:h="markdown",onOpenSource:d,portalContainer:y,demoAnnotations:p,demoDelay:f=1e3,enableDemoMode:b=!1,onAnnotationAdd:R,onAnnotationDelete:v,onAnnotationUpdate:D,onAnnotationsClear:w,onCopy:N,onSubmit:G,copyToClipboard:M=!0,endpoint:A,sessionId:Me,onSessionCreated:Ne,webhookUrl:U,className:Oe}){const[F,me]=n,[,ne]=l.useState(0),[z]=l.useState(()=>Dl(document,()=>ne(c=>c+1)));l.useEffect(()=>(z.start(),()=>z.stop()),[z]);const ve=typeof h=="object"?h.attribute:void 0,Q=l.useMemo(()=>ve?[...a,ve]:a,[a,ve]),V=l.useRef(!0);l.useLayoutEffect(()=>(V.current=!0,()=>{V.current=!1}),[]);const oe=l.useCallback(c=>s?Ql(JSON.stringify([A,t]),c):c(),[A,t,s]),ot=l.useRef(new Map),$e=l.useRef(new Set),Fe=c=>uo(c)&&!$e.current.has(c.id),Re=async(...c)=>{const _=await fi(...c),m=c[2],g=m.id;if(g&&(ot.current.set(g,_.id),$e.current.has(g)&&$e.current.add(_.id)),!s){const S=new URL(m.url||window.location.href).pathname,k=_n(S).find(C=>C.id===g);try{if($e.current.has(g))await Qo(c[0],_.id);else if(k&&k.comment!==m.comment)return await Ps(c[0],_.id,{comment:k.comment}),{..._,comment:k.comment}}catch(C){console.warn("[Agentation] Failed to apply changes made during sync:",C)}}return _},Ze=c=>s?{...c,annotations:c.annotations.filter(_=>!$e.current.has(_.id)&&ql(_.url||c.url,t,window.location.origin))}:c,ht=l.useRef(t);ht.current=t;const kt=(c,_,m,g=t)=>{const S=Rl(c,_n(g),_,ot.current).filter(Fe);g===ht.current&&V.current&&Pt(S),Ts(g,S,m)},[xe,Pt]=l.useState([]),[Kt,sn]=l.useState(!0),[rn,Yt]=l.useState(()=>ad()),[Jt,Rt]=l.useState(!1);l.useLayoutEffect(()=>{Ri()},[]);const dt=l.useRef(null),Et=l.useRef(null),ln=l.useRef(null),Xt=l.useRef(null),Zt=l.useRef(!1),H=l.useRef(!1),te=l.useRef(!1);l.useLayoutEffect(()=>{F&&Zt.current?(Zt.current=!1,ln.current?.querySelector("button:not(:disabled)")?.focus()):!F&&H.current&&(H.current=!1,Et.current?.focus())},[F]),l.useEffect(()=>{const c=m=>{const g=dt.current;g&&m.composedPath().includes(g)&&m.stopPropagation()},_=["mousedown","click","pointerdown"];return _.forEach(m=>o.addEventListener(m,c)),()=>{_.forEach(m=>o.removeEventListener(m,c))}},[o]);const[pe,we]=l.useState(!1),[ce,Ue]=l.useState(!1),[De,de]=l.useState(null),[He,lt]=l.useState({x:0,y:0}),[B,x]=l.useState(null),[j,I]=l.useState(!1),P=Gr(),K=Gr(),[Y,O]=l.useState("idle"),[_e,fe]=l.useState(!1),ke=l.useRef(new Set),Qe=l.useRef(new Set),Ve=l.useRef(),Te=l.useCallback(()=>{!ke.current.size&&!Ve.current&&fe(!1)},[]);l.useEffect(()=>()=>clearTimeout(Ve.current),[]);const[Be,Ee]=l.useState(null),[Ke,et]=l.useState(null),[je,ae]=l.useState([]),[qe,_t]=l.useState(null),bt=l.useRef(null);l.useEffect(()=>()=>{bt.current&&clearTimeout(bt.current)},[]);const[J,jt]=l.useState(null),St=l.useRef(null),Ct=l.useRef(!1),[hn,en]=l.useState(!1);l.useLayoutEffect(()=>{if(J||!St.current)return;const c=St.current;if(St.current=null,B)return;(F&&c.isConnected&&!c.disabled?c:Et.current)?.focus({preventScroll:!0})},[J,F,B]);const[At,It]=l.useState(null),[Xn,Un]=l.useState([]),[mn,lr]=l.useState(0),[ar,cr]=l.useState(!1),[Ye,Zi]=l.useState(!1),[Nt,dr]=l.useState(!1),[gt,fn]=l.useState(!1),[el,_r]=l.useState("main"),[ur,ss]=l.useState(!1),[Pe,rs]=l.useState(!1),[pn,Qn]=l.useState(!1),[Ce,tn]=l.useState([]),[En,gn]=l.useState(null),is=l.useRef(!1),[nt,hr]=l.useState(!1),[mr,ls]=l.useState(!1),[fr,tl]=l.useState(1),[pr,Zd]=l.useState("new-page"),[yt,yo]=l.useState(""),[nl,ol]=l.useState(!1),[se,Ut]=l.useState(null),as=l.useRef(!1),cs=l.useRef({rearrange:null,placements:[]}),yn=l.useRef({rearrange:null,placements:[]}),[sl,gr]=l.useState(0),[rl,il]=l.useState(0),[In,yr]=l.useState([]),[Nn,xr]=l.useState(null),br=l.useRef({designPlacements:Ce,rearrangeState:se,blankCanvas:nt,wireframePurpose:yt});br.current={designPlacements:Ce,rearrangeState:se,blankCanvas:nt,wireframePurpose:yt};const Ln=l.useRef({placements:In,rearrange:Nn}),qn=l.useRef(new Set),xo=l.useRef(new Set),Ot=l.useRef(null),Tn=l.useRef(),wr=Pe&&F&&!pn&&nt;l.useEffect(()=>{if(wr){ls(!1);const c=es(()=>{ls(!0)});return()=>cancelAnimationFrame(c)}else ls(!1)},[wr]);const ds=l.useRef(new Map),_s=l.useRef([]),us=l.useRef(new Map),xn=l.useRef(null),[Lt,hs]=l.useState(!1),[Ft,ll]=l.useState([]),ms=l.useRef(Ft);ms.current=Ft;const[vr,e_]=l.useState(null),fs=l.useRef(null);l.useRef(!1),l.useRef([]),l.useRef(0),l.useRef(null),l.useRef(null),l.useRef(1);const[ps,kr]=l.useState(!1),Dn=l.useRef(null),[Mt,an]=l.useState([]),Gn=l.useRef(!1),xt=()=>{ss(!0)},al=()=>{ss(!1)},jr=()=>{ps||(Dn.current=ze(()=>kr(!0),850))},Sr=()=>{Dn.current&&(clearTimeout(Dn.current),Dn.current=null),kr(!1),al()};l.useEffect(()=>()=>{Dn.current&&clearTimeout(Dn.current)},[]);const[Ge,cl]=l.useState(()=>{try{const c=JSON.parse(localStorage.getItem("feedback-toolbar-settings")??"");return{...Ws,...c,annotationColorId:fo.find(_=>_.id===c.annotationColorId)?c.annotationColorId:Ws.annotationColorId}}catch{return Ws}}),[Qt,Cr]=l.useState(!0),[Mr,$r]=l.useState(!1),dl=l.useCallback(c=>{cl(_=>({..._,...c}))},[]),_l=l.useCallback(()=>{dt.current?.classList.add(L.disableTransitions),Cr(c=>!c),es(()=>{dt.current?.classList.remove(L.disableTransitions)})},[]),ul=!1,nn="off",[ut,gs]=l.useState(s?null:Me??null),Rr=l.useRef(!1),[bn,wn]=l.useState(A?"connecting":"disconnected"),[rt,ys]=l.useState(null),[bo,Er]=l.useState(!1),Vn=l.useRef(null),wo=l.useRef(!1),vn=l.useRef(new Set),vo=l.useRef(new Map),Ir=l.useCallback(c=>{vn.current.add(c),Wt.current===c&&(Wt.current=null)},[]),[cn,ko]=l.useState(new Set),[Tt,Kn]=l.useState(!1),[kn,Bn]=l.useState(!1),[on,xs]=l.useState(!1),jn=l.useRef(null),Dt=l.useRef(null),Jn=l.useRef(null),Pn=l.useRef(null),Zn=l.useRef(!1),Nr=l.useRef(0),Wt=l.useRef(null),Lr=l.useRef(null),bs=8,hl=50,ws=l.useRef(null),jo=l.useRef(null),eo=l.useRef(null),ml=l.useCallback(()=>_r("main"),[]);l.useEffect(()=>{gt||ss(!1)},[gt]),l.useLayoutEffect(()=>{gt&&te.current&&(te.current=!1,dt.current?.querySelector("[data-agentation-settings-panel] button")?.focus())},[gt]);const So=F&&Kt&&!Pe;l.useEffect(()=>{if(So)Ue(!1),we(!0),vn.current.clear();else if(pe){Ue(!0);const c=ze(()=>{we(!1),Ue(!1)},250);return()=>clearTimeout(c)}},[So]),l.useEffect(()=>{Zi(!0),lr(window.scrollY);const c=_n(t);Pt(c.filter(uo)),Si||($r(!0),Si=!0,ze(()=>$r(!1),750));try{const _=localStorage.getItem("feedback-toolbar-theme");_!==null&&Cr(_==="dark")}catch{}try{const _=localStorage.getItem("feedback-toolbar-position");if(_){const m=JSON.parse(_);typeof m.x=="number"&&typeof m.y=="number"&&ys(m)}}catch{}},[t]),l.useEffect(()=>{Ye&&localStorage.setItem("feedback-toolbar-settings",JSON.stringify(Ge))},[Ge,Ye]),l.useEffect(()=>{Ye&&localStorage.setItem("feedback-toolbar-theme",Qt?"dark":"light")},[Qt,Ye]);const Tr=l.useRef(!1);l.useEffect(()=>{const c=Tr.current;Tr.current=bo,c&&!bo&&rt&&Ye&&localStorage.setItem("feedback-toolbar-position",JSON.stringify(rt))},[bo,rt,Ye]),l.useEffect(()=>{if(!A||!Ye||Rr.current)return;Rr.current=!0,wn("connecting");const c=window.location.href;oe(async()=>{try{const m=id(t),g=Me||m;let S=!1;if(g)try{const k=_n(t),C=Ze(await mi(A,g));_s.current=C.annotations.filter(re=>re.kind==="placement"||re.kind==="rearrange"),V.current&&(gs(C.id),wn("connected")),Ds(t,C.id),S=!0;const W=_n(t).filter(uo),ee=new Set(C.annotations.map(re=>re.id)),ie=W.filter(re=>!ee.has(re.id));if(ie.length>0){const le=`${typeof window<"u"?window.location.origin:""}${t}`,Ie=(await Promise.allSettled(ie.map(ue=>Re(A,C.id,{...ue,sessionId:C.id,url:le})))).map((ue,ge)=>ue.status==="fulfilled"?ue.value:(console.warn("[Agentation] Failed to sync annotation:",ue.reason),ie[ge])),Z=[...C.annotations,...Ie];kt(k,Z,C.id)}else kt(k,C.annotations,C.id)}catch(k){console.warn("[Agentation] Could not join session, creating new:",k),ld(t)}if(!S){const k=await Bs(A,c);Ds(t,k.id),V.current&&(gs(k.id),wn("connected"),Ne?.(k.id));const C=s?new Map([[t,_n(t)]]):Jc(),W=typeof window<"u"?window.location.origin:"",ee=[];for(const[ie,re]of C){const le=re.filter(Z=>uo(Z)&&!Z._syncedTo);if(le.length===0)continue;const be=`${W}${ie}`,Ie=ie===t;ee.push((async()=>{try{const Z=Ie?k:await Bs(A,be),ge=(await Promise.allSettled(le.map(Ae=>Re(A,Z.id,{...Ae,sessionId:Z.id,url:be})))).map((Ae,st)=>Ae.status==="fulfilled"?Ae.value:(console.warn("[Agentation] Failed to sync annotation:",Ae.reason),le[st]));kt(le,ge,Z.id,ie)}catch(Z){console.warn(`[Agentation] Failed to sync annotations for ${ie}:`,Z)}})())}await Promise.allSettled(ee)}}catch(m){V.current&&wn("disconnected"),console.warn("[Agentation] Failed to initialize session, using local storage:",m)}})},[A,Me,Ye,Ne,t,oe]),l.useEffect(()=>{if(!A||!Ye)return;const c=async()=>{try{(await fetch(`${A}/health`)).ok?wn("connected"):wn("disconnected")}catch{wn("disconnected")}};c();const _=Ei(c,1e4);return()=>clearInterval(_)},[A,Ye]);const Co=l.useRef(xe),Dr=l.useRef(!1);l.useLayoutEffect(()=>{Co.current=xe,Dr.current=xe.length>0||Ce.length>0||(se?.sections.length??0)>0},[xe,Ce.length,se?.sections.length]);const vs=l.useCallback(c=>{const _=ke.current.has(c);if(_&&(Qe.current.delete(c),Qe.current.size))return;const m=_?new Set(ke.current):new Set([c]);_&&(ke.current.clear(),Te());for(const k of m)vo.current.delete(k),vn.current.delete(k);Pt(k=>k.filter(C=>!m.has(C.id))),ko(k=>new Set([...k].filter(C=>!m.has(C))));const g=_?[]:Co.current.filter(k=>k.kind!=="placement"&&k.kind!=="rearrange"),S=g.findIndex(k=>k.id===c);S>=0&&S<g.length-1&&(_t(k=>k===null?S:Math.min(k,S)),bt.current&&clearTimeout(bt.current),bt.current=ze(()=>_t(null),200))},[Te]);l.useEffect(()=>!A||!Ye||!ut?void 0:Bd(A,ut,()=>Dr.current,m=>{const{id:g,kind:S}=m;if(S==="placement"){for(const[k,C]of ds.current)if(C===g){xn.current?.placements.forget(k),tn(W=>W.filter(ee=>ee.id!==k));break}}else if(S==="rearrange"){for(const[k,C]of us.current)if(C===g){xn.current?.rearrange.forget(k),Ut(W=>{if(!W)return null;const ee=W.sections.filter(ie=>ie.id!==k);return ee.length===0?null:{...W,sections:ee}});break}}else{if(!Co.current.some(k=>k.id===g))return;ko(k=>new Set(k).add(g))}}),[A,Ye,ut]),l.useEffect(()=>{if(!A||!Ye)return;const c=Lr.current==="disconnected",_=bn==="connected";Lr.current=bn,c&&_&&oe(async()=>{try{const g=_n(t).filter(uo);if(g.length===0)return;const k=`${typeof window<"u"?window.location.origin:""}${t}`;let C=ut,W=[];if(C)try{W=Ze(await mi(A,C)).annotations}catch{C=null}C||(C=(await Bs(A,k)).id,V.current&&gs(C),Ds(t,C));const ee=new Set(W.map(re=>re.id)),ie=g.filter(re=>!ee.has(re.id));if(ie.length>0){const le=(await Promise.allSettled(ie.map(Ie=>Re(A,C,{...Ie,sessionId:C,url:k})))).map((Ie,Z)=>Ie.status==="fulfilled"?Ie.value:(console.warn("[Agentation] Failed to sync annotation on reconnect:",Ie.reason),ie[Z])),be=[...W,...le];kt(g,be,C)}}catch(g){console.warn("[Agentation] Failed to sync on reconnect:",g)}})},[bn,A,Ye,ut,t,oe]);const fl=l.useCallback(()=>{Jt||(Rt(!0),fn(!1),me(!1),ze(()=>{cd(!0),Yt(!0),Rt(!1)},400))},[Jt]);l.useEffect(()=>{if(!b||!Ye||!p||p.length===0||xe.length>0)return;const c=[];return c.push(ze(()=>{me(!0)},f-200)),p.forEach((_,m)=>{const g=f+m*300;c.push(ze(()=>{const S=document.querySelector(_.selector);if(!S)return;const k=ct(S),{name:C,path:W}=zn(S),ee={id:`demo-${Date.now()}-${m}`,x:(k.left+k.width/2)/window.innerWidth*100,y:k.top+k.height/2+window.scrollY,comment:_.comment,element:C,elementPath:W,timestamp:Date.now(),selectedText:_.selectedText,boundingBox:{x:k.left,y:k.top+window.scrollY,width:k.width,height:k.height},nearbyText:io(S),cssClasses:lo(S)};Pt(ie=>[...ie,ee])},g))}),()=>{c.forEach(clearTimeout)}},[b,Ye,p,f]),l.useEffect(()=>{const c=()=>{lr(window.scrollY),ne(_=>_+1),cr(!0),eo.current&&clearTimeout(eo.current),eo.current=ze(()=>{cr(!1)},150)};return z.addEventListener("scroll",c,{passive:!0,capture:!0}),()=>{z.removeEventListener("scroll",c,!0),eo.current&&clearTimeout(eo.current)}},[z]),l.useEffect(()=>{if(!Ye)return;const c=xe.filter(_=>!cn.has(_.id));c.length>0?ut?Ts(t,c,ut):Vi(t,c):localStorage.removeItem(nr(t))},[xe,t,Ye,ut,_e,cn]),l.useEffect(()=>{if(Ye&&!is.current){is.current=!0;const c=Zc(t);c.length>0&&tn(c)}},[Ye,t]),l.useEffect(()=>{if(Ye&&is.current&&!nt){const c=Ce.filter(_=>!In.includes(_));c.length>0?ed(t,c):td(t)}},[Ce,t,Ye,nt,In]),l.useEffect(()=>{if(Ye&&!as.current){as.current=!0;const c=nd(t);if(c){const _={...c,sections:c.sections.map(m=>({...m,currentRect:m.currentRect??{...m.originalRect}}))};Ut(_)}}},[Ye,t]),l.useEffect(()=>{Ye&&as.current&&!nt&&(se&&se!==Nn?od(t,se):sd(t))},[se,t,Ye,nt,Nn]);const ks=l.useRef(!1);l.useEffect(()=>{if(Ye&&!ks.current){ks.current=!0;const c=rd(t);c&&(yn.current={rearrange:c.rearrange,placements:c.placements||[]},c.purpose&&yo(c.purpose))}},[Ye,t]),l.useEffect(()=>{if(!Ye||!ks.current||_e)return;const c=yn.current;nt?(se?.sections?.length??0)>0||Ce.length>0||yt?hi(t,{rearrange:se,placements:Ce,purpose:yt}):Uo(t):(c.rearrange?.sections?.length??0)>0||c.placements.length>0||yt?hi(t,{rearrange:c.rearrange,placements:c.placements,purpose:yt}):Uo(t)},[se,Ce,yt,nt,t,Ye,_e]),l.useEffect(()=>{Pe&&!se&&Ut({sections:[],originalOrder:[],detectedAt:Date.now()})},[Pe,se]),l.useEffect(()=>{if(!A||!ut)return;const c={create:m=>oe(()=>fi(A,ut,m)),update:(m,g)=>oe(()=>Ps(A,m,g)),remove:m=>oe(()=>Qo(A,m))};ds.current=new Map,us.current=new Map;const _={placements:wi(c,ds.current,_s.current.filter(m=>m.kind==="placement")),rearrange:wi(c,us.current,_s.current.filter(m=>m.kind==="rearrange"))};return xn.current=_,()=>{_.placements.dispose(),_.rearrange.dispose(),xn.current===_&&(xn.current=null)}},[A,ut,t,oe]),l.useEffect(()=>{const c=window.location.pathname+window.location.search+window.location.hash;xn.current?.placements.replace(Ce.filter(_=>!In.includes(_)).map(_=>({id:_.id,x:_.x/window.innerWidth*100,y:_.y,comment:`Place ${_.type} at (${Math.round(_.x)}, ${Math.round(_.y)}), ${_.width}×${_.height}px${_.text?` — "${_.text}"`:""}`,element:`[design:${_.type}]`,elementPath:"[placement]",timestamp:_.timestamp,url:c,intent:"change",severity:"important",kind:"placement",placement:{componentType:_.type,width:_.width,height:_.height,scrollY:_.scrollY,text:_.text}})))},[Ce,A,ut,t,In]),l.useEffect(()=>{const c=xn.current;if(!c)return;if(se===Nn){c.rearrange.replace([]);return}const _=ze(()=>{const m=window.location.pathname+window.location.search+window.location.hash,g=[];for(const S of se?.sections??[]){const k=S.originalRect,C=S.currentRect,W=Math.abs(k.x-C.x)>1||Math.abs(k.y-C.y)>1||Math.abs(k.width-C.width)>1||Math.abs(k.height-C.height)>1;if(!W&&!S.note)continue;const ee=S.note?` — "${S.note}"`:"";g.push({id:S.id,x:C.x/window.innerWidth*100,y:C.y,comment:W?`Move ${S.label} section (${S.tagName}) — from (${Math.round(k.x)},${Math.round(k.y)}) ${Math.round(k.width)}×${Math.round(k.height)} to (${Math.round(C.x)},${Math.round(C.y)}) ${Math.round(C.width)}×${Math.round(C.height)}${ee}`:`Note on ${S.label} section (${S.tagName})${ee}`,element:S.selector,elementPath:"[rearrange]",timestamp:se.detectedAt,url:m,intent:"change",severity:"important",kind:"rearrange",rearrange:{selector:S.selector,label:S.label,tagName:S.tagName,originalRect:k,currentRect:C}})}c.rearrange.replace(g)},300);return()=>clearTimeout(_)},[se,A,ut,t,Nn]);const js=l.useCallback(()=>{clearTimeout(Tn.current),Qn(!1),rs(!0)},[]);l.useEffect(()=>()=>clearTimeout(Tn.current),[]);const to=l.useCallback(()=>{Qn(!0),rs(!1),gn(null),clearTimeout(Tn.current),Tn.current=ze(()=>{Qn(!1)},300)},[]),Mo=l.useCallback(()=>{const c=Et.current?.getRootNode();H.current=!!c?.activeElement&&!!dt.current?.contains(c.activeElement),H.current&&c?.activeElement?.blur(),fn(!1),Pe&&(Qn(!0),rs(!1),gn(null),clearTimeout(Tn.current),Tn.current=ze(()=>{Qn(!1)},300)),me(!1)},[Pe]),Br=l.useCallback(()=>{Nt||($l(),dr(!0))},[Nt]),$o=l.useCallback(()=>{Nt&&(qr(),dr(!1))},[Nt]),Ss=l.useCallback(()=>{Nt?$o():Br()},[Nt,Br,$o]),no=l.useCallback((c=Mt)=>{const _=c.filter(C=>C.element.isConnected);if(_.length===0){an([]);return}const m=_[0],g=m.element,S=_.length>1,k=_.map(C=>ct(C.element));if(S){const C={left:Math.min(...k.map(ge=>ge.left)),top:Math.min(...k.map(ge=>ge.top)),right:Math.max(...k.map(ge=>ge.right)),bottom:Math.max(...k.map(ge=>ge.bottom))},W=_.slice(0,5).map(ge=>ge.name).join(", "),ee=_.length>5?` +${_.length-5} more`:"",ie=k.map(ge=>({x:ge.left,y:ge.top+window.scrollY,width:ge.width,height:ge.height})),le=_[_.length-1].element,be=k[k.length-1],Ie=be.left+be.width/2,Z=be.top+be.height/2,ue=zs(le);x({id:Date.now().toString(),x:Ie/window.innerWidth*100,y:ue?Z:Z+window.scrollY,clientY:Z,element:`${_.length} elements: ${W}${ee}`,elementPath:"multi-select",boundingBox:{x:C.left,y:C.top+window.scrollY,width:C.right-C.left,height:C.bottom-C.top},isMultiSelect:!0,isFixed:ue,elementBoundingBoxes:ie,multiSelectElements:_.map(ge=>ge.element),targetElement:le,fullPath:mo(g),accessibility:Fo(g),computedStyles:Oo(g),computedStylesObj:Ao(g),nearbyElements:Po(g),cssClasses:lo(g),nearbyText:io(g),sourceFile:Ko(g),attributes:ho(g,Q)})}else{const C=k[0],W=zs(g);x({id:Date.now().toString(),x:C.left/window.innerWidth*100,y:W?C.top:C.top+window.scrollY,clientY:C.top,element:m.name,elementPath:m.path,boundingBox:{x:C.left,y:W?C.top:C.top+window.scrollY,width:C.width,height:C.height},isFixed:W,fullPath:mo(g),accessibility:Fo(g),computedStyles:Oo(g),computedStylesObj:Ao(g),nearbyElements:Po(g),cssClasses:lo(g),nearbyText:io(g),reactComponents:m.reactComponents,targetElement:g,sourceFile:Ko(g),attributes:ho(g,Q)})}an([]),de(null)},[Mt,Q]);l.useEffect(()=>{F||(x(null),jt(null),It(null),Un([]),de(null),fn(!1),an([]),Gn.current=!1,Nt&&$o())},[F,Nt,$o]),l.useEffect(()=>()=>{qr()},[]),l.useEffect(()=>{if(!F)return;const c=["p","span","h1","h2","h3","h4","h5","h6","li","td","th","label","blockquote","figcaption","caption","legend","dt","dd","pre","code","em","strong","b","i","u","s","a","time","address","cite","q","abbr","dfn","mark","small","sub","sup","[contenteditable]"].join(", "),_=document.createElement("style");return _.id="agentation-cursor",_.textContent=`
      body { cursor: crosshair !important; }
      body :is(${c}) { cursor: text !important; }
    `,document.head.appendChild(_),()=>{const m=document.getElementById("agentation-cursor");m&&m.remove()}},[F]),l.useEffect(()=>{if(vr!==null&&F)return document.documentElement.setAttribute("data-drawing-hover",""),()=>document.documentElement.removeAttribute("data-drawing-hover")},[vr,F]),l.useEffect(()=>{if(!F||B||J||Lt||Pe)return;let c=null;const _=(k,C,W)=>{const ee=Jo(k,C),ie=W?Kr(k,C):ee;if(!ie||pt(ie,"[data-feedback-toolbar], [data-annotation-popup], [data-annotation-marker]")){de(null);return}const{name:re,elementName:le,path:be,reactComponents:Ie}=Vo(ie,nn,Q);de({element:re,elementName:le,elementPath:be,rect:ct(ie),reactComponents:Ie,isPiercing:W&&ie!==ee}),lt({x:k,y:C})},m=k=>{const C=k.composedPath()[0]||k.target;if(pt(C,"[data-feedback-toolbar], [data-annotation-popup], [data-annotation-marker]")){c=null,de(null);return}c={x:k.clientX,y:k.clientY},_(k.clientX,k.clientY,un(k))},g=k=>{(k.key==="Meta"||k.key==="Control")&&c&&_(c.x,c.y,un(k))},S=()=>{c=null,de(null)};return z.addEventListener("mousemove",m),z.addEventListener("keydown",g),z.addEventListener("keyup",g),z.addEventListener("mouseleave",S),window.addEventListener("blur",S),()=>{z.removeEventListener("mousemove",m),z.removeEventListener("keydown",g),z.removeEventListener("keyup",g),z.removeEventListener("mouseleave",S),window.removeEventListener("blur",S)}},[F,B,J,Lt,Pe,nn,Q]);const Ro=l.useCallback((c,_)=>{if(J&&!kn){jo.current?.shake();return}if(B&&!Tt){if(dt.current?.querySelector("[data-annotation-popup]:not([data-annotation-card]) textarea")?.value.trim()){ws.current?.shake();return}Kn(!0)}if(St.current=_??null,Ct.current=_?.matches(":focus-visible")??!1,en(!1),Bn(!1),jt(c),Ee(null),et(null),ae([]),c.elementBoundingBoxes?.length){const m=[];for(const g of c.elementBoundingBoxes){const S=g.x+g.width/2,k=g.y+g.height/2-window.scrollY,C=Wo(S,k,g);C&&m.push(C)}Un(m),It(null)}else if(c.boundingBox){const m=c.boundingBox,g=m.x+m.width/2,S=c.isFixed?m.y+m.height/2:m.y+m.height/2-window.scrollY,k=Wo(g,S,m);if(k){const C=ct(k),W=C.width/m.width,ee=C.height/m.height;W<.5||ee<.5?It(null):It(k)}else It(null);Un([])}else It(null),Un([])},[B,Tt,J,kn]);l.useEffect(()=>{if(!F||Lt||Pe)return;const c=_=>{if(Zn.current){Zn.current=!1,_.preventDefault(),_.stopPropagation();return}const m=_.composedPath()[0]||_.target;if(pt(m,"[data-feedback-toolbar]")||pt(m,"[data-annotation-popup]")||pt(m,"[data-annotation-marker]"))return;if(un(_)&&!B&&!J){_.preventDefault(),_.stopPropagation(),Gn.current=_.shiftKey;const ge=Kr(_.clientX,_.clientY);if(!ge)return;const Ae=ct(ge),{name:st,path:wt,reactComponents:ye}=Vo(ge,nn,Q),he=Mt.findIndex(We=>We.element===ge);he>=0?an(We=>We.filter((it,Vt)=>Vt!==he)):an(We=>[...We,{element:ge,rect:Ae,name:st,path:wt,reactComponents:ye??void 0}]);return}const g=pt(m,"button, a, input, select, textarea, [role='button'], [onclick]");if(Ge.blockInteractions&&(_.preventDefault(),_.stopPropagation()),B&&!Tt){if(g&&!Ge.blockInteractions)return;_.preventDefault(),ws.current?.shake();return}if(J&&!kn){if(g&&!Ge.blockInteractions)return;_.preventDefault(),jo.current?.shake();return}_.preventDefault();const S=Jo(_.clientX,_.clientY);if(!S)return;const{name:k,path:C,reactComponents:W}=Vo(S,nn,Q),ee=ct(S),ie=_.clientX/window.innerWidth*100,re=zs(S),le=re?_.clientY:_.clientY+window.scrollY,be=S.ownerDocument.defaultView?.getSelection();let Ie;be&&be.toString().trim().length>0&&(Ie=be.toString().trim().slice(0,500));const Z=Ao(S),ue=Oo(S);Kn(!1),x({id:Date.now().toString(),x:ie,y:le,clientY:_.clientY,element:k,elementPath:C,selectedText:Ie,boundingBox:{x:ee.left,y:re?ee.top:ee.top+window.scrollY,width:ee.width,height:ee.height},nearbyText:io(S),cssClasses:lo(S),isFixed:re,fullPath:mo(S),accessibility:Fo(S),computedStyles:ue,computedStylesObj:Z,nearbyElements:Po(S),reactComponents:W??void 0,sourceFile:Ko(S),attributes:ho(S,Q),frame:Il(S,_.clientX,_.clientY),targetElement:S}),de(null)};return z.addEventListener("click",c,!0),()=>z.removeEventListener("click",c,!0)},[F,Lt,Pe,B,Tt,J,kn,Ge.blockInteractions,nn,Q,Mt]),l.useEffect(()=>{if(!F)return;const c=m=>{const g=(m.key==="Meta"||m.key==="Control")&&!un(m),S=m.key==="Shift"&&Gn.current;(g||S)&&!Dt.current&&Mt.length>0&&no()},_=()=>{Gn.current=!1,an([]),de(null),jn.current=null,Dt.current=null,xs(!1),Pn.current?.replaceChildren()};return z.addEventListener("keyup",c),window.addEventListener("blur",_),()=>{z.removeEventListener("keyup",c),window.removeEventListener("blur",_)}},[F,Mt,no]),l.useEffect(()=>{if(!F||B||Lt||Pe)return;const c=_=>{if(_.button!==0)return;Zn.current=!1;const m=_.composedPath()[0]||_.target;if(pt(m,"[data-feedback-toolbar]")||pt(m,"[data-annotation-marker]")||pt(m,"[data-annotation-popup]"))return;const g=new Set(["P","SPAN","H1","H2","H3","H4","H5","H6","LI","TD","TH","LABEL","BLOCKQUOTE","FIGCAPTION","CAPTION","LEGEND","DT","DD","PRE","CODE","EM","STRONG","B","I","U","S","A","TIME","ADDRESS","CITE","Q","ABBR","DFN","MARK","SMALL","SUB","SUP"]);!un(_)&&(g.has(m.tagName)||m.isContentEditable)||(_.preventDefault(),jn.current={x:_.clientX,y:_.clientY})};return z.addEventListener("mousedown",c),()=>z.removeEventListener("mousedown",c)},[F,B,Lt,Pe]),l.useEffect(()=>{if(!F||B)return;const c=_=>{if(!jn.current)return;const m=_.clientX-jn.current.x,g=_.clientY-jn.current.y,S=m*m+g*g,k=bs*bs;if(!on&&S>=k&&(Dt.current=jn.current,xs(!0),_.preventDefault()),(on||S>=k)&&Dt.current){if(Jn.current){const ye=Math.min(Dt.current.x,_.clientX),he=Math.min(Dt.current.y,_.clientY),We=Math.abs(_.clientX-Dt.current.x),it=Math.abs(_.clientY-Dt.current.y);Jn.current.style.transform=`translate(${ye}px, ${he}px)`,Jn.current.style.width=`${We}px`,Jn.current.style.height=`${it}px`}const C=Date.now();if(C-Nr.current<hl)return;Nr.current=C;const W=Dt.current.x,ee=Dt.current.y,ie=Math.min(W,_.clientX),re=Math.min(ee,_.clientY),le=Math.max(W,_.clientX),be=Math.max(ee,_.clientY),Ie=(ie+le)/2,Z=(re+be)/2,ue=new Set,ge=[[ie,re],[le,re],[ie,be],[le,be],[Ie,Z],[Ie,re],[Ie,be],[ie,Z],[le,Z]];for(const[ye,he]of ge){const We=document.elementsFromPoint(ye,he);for(const it of We)it instanceof HTMLElement&&ue.add(it)}const Ae=z.querySelectorAll("button, a, input, img, p, h1, h2, h3, h4, h5, h6, li, label, td, th, div, span, section, article, aside, nav");for(const ye of Ae)if(ye instanceof HTMLElement){const he=ct(ye),We=he.left+he.width/2,it=he.top+he.height/2,Vt=We>=ie&&We<=le&&it>=re&&it<=be,zt=Math.min(he.right,le)-Math.max(he.left,ie),so=Math.min(he.bottom,be)-Math.max(he.top,re),Do=zt>0&&so>0?zt*so:0,mt=he.width*he.height,ro=mt>0?Do/mt:0;(Vt||ro>.5)&&ue.add(ye)}const st=[],wt=new Set(["BUTTON","A","INPUT","IMG","P","H1","H2","H3","H4","H5","H6","LI","LABEL","TD","TH","SECTION","ARTICLE","ASIDE","NAV"]);for(const ye of ue){if(pt(ye,"[data-feedback-toolbar]")||pt(ye,"[data-annotation-marker]"))continue;const he=ct(ye);if(!(he.width>window.innerWidth*.8&&he.height>window.innerHeight*.5)&&!(he.width<10||he.height<10)&&he.left<le&&he.right>ie&&he.top<be&&he.bottom>re){const We=ye.tagName;let it=wt.has(We);if(!it&&(We==="DIV"||We==="SPAN")){const Vt=ye.textContent&&ye.textContent.trim().length>0,zt=ye.onclick!==null||ye.getAttribute("role")==="button"||ye.getAttribute("role")==="link"||ye.classList.contains("clickable")||ye.hasAttribute("data-clickable");(Vt||zt)&&!ye.querySelector("p, h1, h2, h3, h4, h5, h6, button, a")&&(it=!0)}if(it){let Vt=!1;for(const zt of st)if(zt.left<=he.left&&zt.right>=he.right&&zt.top<=he.top&&zt.bottom>=he.bottom){Vt=!0;break}Vt||st.push(he)}}}if(Pn.current){const ye=Pn.current;for(;ye.children.length>st.length;)ye.removeChild(ye.lastChild);st.forEach((he,We)=>{let it=ye.children[We];it||(it=document.createElement("div"),it.className=L.selectedElementHighlight,ye.appendChild(it)),it.style.transform=`translate(${he.left}px, ${he.top}px)`,it.style.width=`${he.width}px`,it.style.height=`${he.height}px`})}}};return z.addEventListener("mousemove",c,{passive:!0}),()=>z.removeEventListener("mousemove",c)},[F,B,on,bs]),l.useEffect(()=>{if(!F)return;const c=_=>{const m=on,g=Dt.current;if(on&&g){Zn.current=!0;const S=Math.min(g.x,_.clientX),k=Math.min(g.y,_.clientY),C=Math.max(g.x,_.clientX),W=Math.max(g.y,_.clientY),ee=[];z.querySelectorAll("button, a, input, img, p, h1, h2, h3, h4, h5, h6, li, label, td, th").forEach(Z=>{if(!(Z instanceof HTMLElement)||pt(Z,"[data-feedback-toolbar]")||pt(Z,"[data-annotation-marker]"))return;const ue=ct(Z);ue.width>window.innerWidth*.8&&ue.height>window.innerHeight*.5||ue.width<10||ue.height<10||ue.left<C&&ue.right>S&&ue.top<W&&ue.bottom>k&&ee.push({element:Z,rect:ue})});const re=ee.filter(({element:Z})=>!ee.some(({element:ue})=>ue!==Z&&Z.contains(ue))),le=_.clientX/window.innerWidth*100,be=_.clientY+window.scrollY,Ie=(un(_)||Mt.length>0)&&!B&&!J;if(re.length>0)if(Ie){const Z=[...Mt];for(const{element:ue,rect:ge}of re){if(Z.some(ye=>ye.element===ue))continue;const{name:Ae,path:st,reactComponents:wt}=Vo(ue,nn,Q);Z.push({element:ue,rect:ge,name:Ae,path:st,reactComponents:wt??void 0})}Gn.current=_.shiftKey,un(_)?an(Z):no(Z)}else{const Z=re.reduce((ye,{rect:he})=>({left:Math.min(ye.left,he.left),top:Math.min(ye.top,he.top),right:Math.max(ye.right,he.right),bottom:Math.max(ye.bottom,he.bottom)}),{left:1/0,top:1/0,right:-1/0,bottom:-1/0}),ue=re.slice(0,5).map(({element:ye})=>zn(ye).name).join(", "),ge=re.length>5?` +${re.length-5} more`:"",Ae=re[0].element,st=Ao(Ae),wt=Oo(Ae);x({id:Date.now().toString(),x:le,y:be,clientY:_.clientY,element:`${re.length} elements: ${ue}${ge}`,elementPath:"multi-select",boundingBox:{x:Z.left,y:Z.top+window.scrollY,width:Z.right-Z.left,height:Z.bottom-Z.top},isMultiSelect:!0,fullPath:mo(Ae),accessibility:Fo(Ae),computedStyles:wt,computedStylesObj:st,nearbyElements:Po(Ae),cssClasses:lo(Ae),nearbyText:io(Ae),sourceFile:Ko(Ae),attributes:ho(Ae,Q)})}else if(Ie&&!un(_))no();else if(!Ie){const Z=Math.abs(C-S),ue=Math.abs(W-k);Z>20&&ue>20&&x({id:Date.now().toString(),x:le,y:be,clientY:_.clientY,element:"Area selection",elementPath:`region at (${Math.round(S)}, ${Math.round(k)})`,boundingBox:{x:S,y:k+window.scrollY,width:Z,height:ue},isMultiSelect:!0})}de(null)}else m&&(Zn.current=!0);jn.current=null,Dt.current=null,xs(!1),Pn.current&&(Pn.current.innerHTML="")};return z.addEventListener("mouseup",c),()=>z.removeEventListener("mouseup",c)},[F,on,B,J,nn,Q,Mt,no]);const qt=l.useCallback(async(c,_,m)=>{const g=Ge.webhookUrl||U;if(!g||!Ge.webhooksEnabled&&!m)return!1;try{return(await fetch(g,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({event:c,timestamp:Date.now(),url:typeof window<"u"?window.location.href:void 0,..._})})).ok}catch(S){return console.warn("[Agentation] Webhook failed:",S),!1}},[U,Ge.webhookUrl,Ge.webhooksEnabled]),pl=l.useCallback(c=>{if(!B||B.isSubmitted)return;const _={id:B.id,x:B.x,y:B.y,comment:c,element:B.element,elementPath:B.elementPath,timestamp:Date.now(),selectedText:B.selectedText,boundingBox:B.boundingBox,nearbyText:B.nearbyText,cssClasses:B.cssClasses,isMultiSelect:B.isMultiSelect,isFixed:B.isFixed,fullPath:B.fullPath,accessibility:B.accessibility,computedStyles:B.computedStyles,nearbyElements:B.nearbyElements,reactComponents:B.reactComponents,sourceFile:B.sourceFile,attributes:B.attributes,frame:B.frame,elementBoundingBoxes:B.elementBoundingBoxes,...A&&ut?{sessionId:ut,url:typeof window<"u"?window.location.href:void 0,status:"pending"}:{}};Pt(m=>[...m,_]),x({...B,isSubmitted:!0}),Wt.current=_.id,R?.(_),qt("annotation.add",{annotation:_}),Kn(!0),window.getSelection()?.removeAllRanges(),A&&ut&&oe(async()=>{const m=await Re(A,ut,_);if(s){const g=_n(t);Ts(t,g.map(S=>S.id===_.id?{...S,id:m.id}:S),ut)}!V.current||$e.current.has(_.id)||m.id!==_.id&&(vo.current.set(m.id,_.id),Wt.current===_.id&&(Wt.current=m.id),Pt(g=>g.map(S=>S.id===_.id?{...S,id:m.id}:S)),vn.current.delete(_.id)&&vn.current.add(m.id))}).catch(m=>{console.warn("[Agentation] Failed to sync annotation:",m)})},[B,R,qt,A,ut,oe,t,s]),Cs=l.useCallback(()=>{Kn(!0)},[]),Ms=l.useCallback(()=>{x(null),Kn(!1)},[]),$s=l.useCallback(c=>{if($e.current.has(c))return;$e.current.add(c);const _=xe.find(m=>m.id===c);J?.id===c&&(en(!1),Bn(!0)),ko(m=>new Set(m).add(c)),_&&(v?.(_),qt("annotation.delete",{annotation:_})),A&&oe(()=>Qo(A,ot.current.get(c)??c)).catch(m=>{console.warn("[Agentation] Failed to delete annotation from server:",m)})},[xe,J,v,qt,A,oe]),Eo=l.useCallback(c=>{if(!c){Ee(null),et(null),ae([]);return}if(Ee(c.id),c.elementBoundingBoxes?.length){const _=[];for(const m of c.elementBoundingBoxes){const g=m.x+m.width/2,S=m.y+m.height/2-window.scrollY,k=Wo(g,S,m);k&&_.push(k)}ae(_),et(null)}else if(c.boundingBox){const _=c.boundingBox,m=_.x+_.width/2,g=c.isFixed?_.y+_.height/2:_.y+_.height/2-window.scrollY,S=Wo(m,g,_);if(S){const k=ct(S),C=k.width/_.width,W=k.height/_.height;C<.5||W<.5?et(null):et(S)}else et(null);ae([])}else et(null),ae([])},[]),gl=l.useCallback(c=>{if(!J)return;const _={...J,comment:c};jt(_),Pt(m=>m.map(g=>g.id===J.id?_:g)),D?.(_),qt("annotation.update",{annotation:_}),A&&oe(()=>Ps(A,ot.current.get(J.id)??J.id,{comment:c})).catch(m=>{console.warn("[Agentation] Failed to update annotation on server:",m)}),en(Ct.current||!!St.current?.matches(":hover")),Bn(!0)},[J,D,qt,A,oe]),yl=l.useCallback(()=>{en(Ct.current||!!St.current?.matches(":hover")),Bn(!0)},[]),xl=l.useCallback(()=>{hn&&J&&!B&&Ee(J.id),jt(null),It(null),Un([]),Bn(!1)},[hn,J,B]),Io=l.useCallback((c,_)=>{if(!c.length&&!_)return;fe(!0);const m={placements:[...Ln.current.placements,...c],rearrange:_??Ln.current.rearrange};Ln.current=m,yr(m.placements),xr(m.rearrange),clearTimeout(Ve.current),Ve.current=ze(()=>{tn(g=>g.filter(S=>!m.placements.includes(S))),Ut(g=>g===m.rearrange?null:g),Ln.current={placements:[],rearrange:null},yr([]),xr(null),Ve.current=void 0,Te()},200)},[Te]),Sn=l.useCallback(()=>{if(!V.current)return;const c=new Map(Co.current.map(W=>[W.id,W])),_=[];for(const W of xe){const ee=c.get(ot.current.get(W.id)??W.id)??c.get(W.id);ee&&ee.comment===W.comment&&!$e.current.has(ee.id)&&!_.includes(ee)&&_.push(ee)}const m=_.length,g=br.current,S=Ce.filter(W=>g.designPlacements.includes(W)&&!Ln.current.placements.includes(W)),k=se===g.rearrangeState&&se!==Ln.current.rearrange?se:null,C=Ft.filter(W=>ms.current.includes(W));if(!(m===0&&C.length===0&&S.length===0&&!k)){for(const W of _)$e.current.add(W.id),ke.current.add(W.id),Qe.current.add(W.id);if(ko(W=>new Set([...W,..._.map(ee=>ee.id)])),w?.(_),qt("annotations.clear",{annotations:_}),A&&Promise.all(_.map(W=>oe(()=>Qo(A,ot.current.get(W.id)??W.id)).catch(ee=>{console.warn("[Agentation] Failed to delete annotation from server:",ee)}))),fe(!0),ll(W=>W.filter(ee=>!C.includes(ee))),C.length>0&&C.length===ms.current.length){const W=fs.current;W?.getContext("2d")?.clearRect(0,0,W.width,W.height)}Io(S,k),nt===g.blankCanvas&&yt===g.wireframePurpose&&Ce===g.designPlacements&&se===g.rearrangeState&&(nt&&hr(!1),yt&&yo(""),yn.current={rearrange:null,placements:[]},Uo(t)),Te()}},[t,xe,Ft,Ce,se,nt,yt,w,qt,A,oe,Te,Io]),Rs=l.useCallback(async()=>{const c=P.start(),_=typeof window<"u"?window.location.pathname+window.location.search+window.location.hash:t,m=Pe&&nt;let g;if(m){if(Ce.length===0&&!se&&!yt)return;g=r?Zo(_,r):""}else{if(g=yi(xe,_,Ge.outputDetail,{appName:r}),!g&&Ft.length===0&&Ce.length===0&&!se)return;g||(g=Zo(_,r))}if(!m&&Ft.length>0){const k=new Set;for(const ie of xe)ie.drawingIndex!=null&&k.add(ie.drawingIndex);const C=fs.current;C&&(C.style.visibility="hidden");const W=[],ee=window.scrollY;for(let ie=0;ie<Ft.length;ie++){if(k.has(ie))continue;const re=Ft[ie];if(re.points.length<2)continue;const le=re.fixed?re.points:re.points.map(at=>({x:at.x,y:at.y-ee}));let be=1/0,Ie=1/0,Z=-1/0,ue=-1/0;for(const at of le)be=Math.min(be,at.x),Ie=Math.min(Ie,at.y),Z=Math.max(Z,at.x),ue=Math.max(ue,at.y);const ge=Z-be,Ae=ue-Ie,st=Math.hypot(ge,Ae),wt=le[0],ye=le[le.length-1],he=Math.hypot(ye.x-wt.x,ye.y-wt.y);let We;const it=he<st*.35,Vt=ge/Math.max(Ae,1);if(it&&st>20){const at=Math.max(ge,Ae)*.15;let dn=0;for(const Cn of le){const wl=Cn.x-be<at,vl=Z-Cn.x<at,kl=Cn.y-Ie<at,jl=ue-Cn.y<at;(wl||vl)&&(kl||jl)&&dn++}We=dn>le.length*.15?"box":"circle"}else Vt>3&&Ae<40?We="underline":he>st*.5?We="arrow":We="drawing";const zt=Math.min(10,le.length),so=Math.max(1,Math.floor(le.length/zt)),Do=new Set,mt=[],ro=[wt];for(let at=so;at<le.length-1;at+=so)ro.push(le[at]);ro.push(ye);for(const at of ro){const dn=Jo(at.x,at.y);if(!dn||Do.has(dn)||pt(dn,"[data-feedback-toolbar]"))continue;Do.add(dn);const{name:Cn}=zn(dn);mt.includes(Cn)||mt.push(Cn)}const Bo=`${Math.round(be)},${Math.round(Ie)} → ${Math.round(Z)},${Math.round(ue)}`;let On;(We==="circle"||We==="box")&&mt.length>0?On=`${We==="box"?"Boxed":"Circled"} **${mt[0]}**${mt.length>1?` (and ${mt.slice(1).join(", ")})`:""} (region: ${Bo})`:We==="underline"&&mt.length>0?On=`Underlined **${mt[0]}** (${Bo})`:We==="arrow"&&mt.length>=2?On=`Arrow from **${mt[0]}** to **${mt[mt.length-1]}** (${Math.round(wt.x)},${Math.round(wt.y)} → ${Math.round(ye.x)},${Math.round(ye.y)})`:mt.length>0?On=`${We==="arrow"?"Arrow":"Drawing"} near **${mt.join("**, **")}** (region: ${Bo})`:On=`Drawing at ${Bo}`,W.push(On)}C&&(C.style.visibility=""),W.length>0&&(g+=`
**Drawings:**
`,W.forEach((ie,re)=>{g+=`${re+1}. ${ie}
`}))}if((Ce.length>0||m&&yt)&&(g+=`
`+_i(Ce,{width:window.innerWidth,height:window.innerHeight},{blankCanvas:nt,wireframePurpose:yt||void 0},Ge.outputDetail)),se){const k=ui(se,Ge.outputDetail,{width:window.innerWidth,height:window.innerHeight});k&&(g+=`
`+k)}if(g=xi(xe,g,h),!g){I(!1);return}const S=!M||await Td(g);N?.(g),P.isCurrent(c)&&(I(S),S&&(P.schedule(c,()=>I(!1),2e3),Ge.autoClearAfterCopy&&P.schedule(c,Sn,500)))},[xe,Ft,Ce,se,nt,Pe,pr,yt,t,Ge.outputDetail,nn,Q,Ge.autoClearAfterCopy,Sn,P,M,h,r,N]),Es=Ci(Ge.webhookUrl)||Ci(U||""),Gt=G!=null||Es&&!Ge.webhooksEnabled,No=F?Gt?337:297:44,Is=l.useCallback(async()=>{const c=K.start(),_=typeof window<"u"?window.location.href:t,m=typeof window<"u"?window.location.pathname+window.location.search+window.location.hash:t;let g=yi(xe,m,Ge.outputDetail,{appName:r});if(!g&&Ce.length===0&&!se)return;if(g||(g=Zo(m,r)),Ce.length>0&&(g+=`
`+_i(Ce,{width:window.innerWidth,height:window.innerHeight},{blankCanvas:nt,wireframePurpose:yt||void 0},Ge.outputDetail)),se){const W=ui(se,Ge.outputDetail,{width:window.innerWidth,height:window.innerHeight});W&&(g+=`
`+W)}O("sending");let S=!0;try{await G?.(g,xe)}catch(W){console.warn("[Agentation] Submit callback failed:",W),S=!1}if(!K.isCurrent(c))return;const k=Es?await qt("submit",{output:g,annotations:xe,url:_},!0):!0,C=S&&k&&Gt;K.isCurrent(c)&&(O(C?"sent":"failed"),K.schedule(c,()=>O("idle"),2500),C&&Ge.autoClearAfterCopy&&K.schedule(c,Sn,500))},[G,r,qt,xe,Ce,se,nt,pr,t,Ge.outputDetail,nn,Q,Ge.autoClearAfterCopy,Sn,Es,Gt,K]);l.useEffect(()=>{const _=(k=!1)=>{Vn.current?.dragging&&(wo.current=k,Er(!1)),Vn.current=null},m=k=>{const C=Vn.current;if(!C)return;if((k.buttons&1)===0){_();return}const W=k.clientX-C.x,ee=k.clientY-C.y,ie=Math.sqrt(W*W+ee*ee);if(!C.dragging&&ie>10&&(C.dragging=!0,Er(!0)),C.dragging){let re=C.toolbarX+W,le=C.toolbarY+ee;const be=20,Ie=337,Z=44,ge=Ie-No,Ae=be-ge,st=window.innerWidth-be-Ie;re=Math.max(Ae,Math.min(st,re)),le=Math.max(be,Math.min(window.innerHeight-Z-be,le)),ys({x:re,y:le})}},g=()=>_(!0),S=()=>_();return z.addEventListener("mousemove",m),z.addEventListener("mouseup",g,!0),window.addEventListener("blur",S),()=>{z.removeEventListener("mousemove",m),z.removeEventListener("mouseup",g,!0),window.removeEventListener("blur",S)}},[No]);const bl=l.useCallback(c=>{if(wo.current=!1,Vn.current=null,c.button!==0||c.target.closest("button")&&(c.target.closest("button")!==Et.current||F)||c.target.closest("[data-agentation-settings-panel]"))return;const _=c.currentTarget.parentElement;if(!_)return;const m=ct(_);Vn.current={x:c.clientX,y:c.clientY,toolbarX:m.left,toolbarY:m.top,dragging:!1}},[F]);l.useLayoutEffect(()=>{if(!rt)return;const c=()=>{let S=rt.x,k=rt.y;const ee=20-(337-No),ie=window.innerWidth-20-337;S=Math.max(ee,Math.min(ie,S)),k=Math.max(20,Math.min(window.innerHeight-44-20,k)),(S!==rt.x||k!==rt.y)&&ys({x:S,y:k})};return c(),window.addEventListener("resize",c),()=>window.removeEventListener("resize",c)},[rt,No]),l.useEffect(()=>{if(!i)return;const c=m=>{if(m.defaultPrevented||m.isComposing||m.altKey)return;const g=m.composedPath()[0]||m.target,S=g.tagName==="INPUT"||g.tagName==="TEXTAREA"||g.tagName==="SELECT"||g.isContentEditable;if(m.key==="Escape"){if(y&&!B&&!J&&(F||gt||Pe||Lt||Mt.length)&&(m.preventDefault(),m.stopPropagation()),gt){m.preventDefault(),fn(!1),Xt.current?.focus();return}if(Pe){En?gn(null):to();return}if(Lt){hs(!1);return}if(Mt.length>0){an([]);return}B||J||F&&(xt(),Mo())}if((m.metaKey||m.ctrlKey)&&m.shiftKey&&(m.key==="f"||m.key==="F")){m.preventDefault(),xt(),F?Mo():(Et.current?.blur(),Zt.current=!0,me(!0));return}!F||S||m.metaKey||m.ctrlKey||m.repeat||((m.key==="p"||m.key==="P")&&(m.preventDefault(),xt(),Ss()),(m.key==="l"||m.key==="L")&&(m.preventDefault(),xt(),Lt&&hs(!1),gt&&fn(!1),B&&Cs(),Pe?to():js()),(m.key==="h"||m.key==="H")&&xe.length>0&&(m.preventDefault(),xt(),sn(k=>!k)),(m.key==="c"||m.key==="C")&&(xe.length>0||Ce.length>0||se)&&(m.preventDefault(),xt(),Rs()),(m.key==="x"||m.key==="X")&&(xe.length>0||Ce.length>0||se)&&(m.preventDefault(),xt(),Sn(),Ce.length>0&&tn([]),se&&Ut(null)),(m.key==="s"||m.key==="S")&&xe.length>0&&Gt&&Y==="idle"&&(m.preventDefault(),xt(),Is()))},_=!!y;return z.addEventListener("keydown",c,_),()=>z.removeEventListener("keydown",c,_)},[i,y,J,F,Lt,Pe,En,Ce,se,B,xe.length,Gt,Y,Is,Ss,Rs,Sn,Mt,gt,Mo,js,to]);const oo=xe.length>0,Lo=Nl(),To=xe.filter(c=>c.kind!=="placement"&&c.kind!=="rearrange"),Pr=To.flatMap((c,_)=>{const m=Lo(c);return m?[{annotation:m,index:_}]:[]}),Ar=B&&!B.isSubmitted?Lo({...B,comment:"",timestamp:0}):null,Or=[...pe?Pr.map(c=>({...c,pending:!1})):[],...Ar?[{annotation:Ar,index:To.length,pending:!0}]:[]];l.useEffect(()=>{const c=new Set(pe&&!rn?Pr.map(({annotation:_})=>_.id):[]);Wt.current&&!c.has(Wt.current)&&(Wt.current=null);for(const _ of cn)c.has(_)||vs(_)}),l.useEffect(()=>{J&&cn.has(J.id)&&(en(!1),Bn(!0))},[J,cn]);const Fr=l.useCallback(c=>{!ce&&c.id!==Wt.current&&Eo(c)},[ce,Eo]),Wr=l.useCallback(c=>{Be===c&&Eo(null)},[Be,Eo]),zr=l.useCallback((c,_)=>{if(J&&!kn){jo.current?.shake();return}Tt&&Ms(),Ge.markerClickBehavior==="delete"?$s(c.id):Ro(c,_)},[Ge.markerClickBehavior,$s,Ro,Tt,Ms,J,kn]),Bt=J??(So&&!B&&!_e?xe.find(c=>c.id===Be&&!cn.has(c.id)):null),Hr=Nt?"Resume animations":"Pause animations",Yr=Pe?"Exit layout mode":"Layout mode",Xr=Kt?"Hide markers":"Show markers",Ur=h!=="markdown"&&!xi(xe,"",h),Qr=typeof h=="object"?`Copy ${h.attribute}`:h==="source"?"Copy source paths":h==="classes"?"Copy classes":Pe&&nt?"Copy layout":"Copy feedback",An=F?0:-1;return!Ye||rn?null:e.jsxs(Vl,{host:"agentation-toolbar",className:Oe,children:[e.jsxs("style",{"data-agentation-styles":"toolbar",children:[Gd,Vd]}),e.jsxs("div",{ref:dt,className:L.positionContext,style:{display:"contents"},"data-agentation-theme":Qt?"dark":"light","data-agentation-accent":Ge.annotationColorId,"data-agentation-root":"",children:[e.jsx("div",{className:L.toolbar,"data-feedback-toolbar":!0,"data-agentation-toolbar":!0,"data-dragging":bo||void 0,style:rt?{left:rt.x,top:rt.y,right:"auto",bottom:"auto"}:void 0,children:e.jsxs("div",{className:`${L.toolbarContainer} ${F?L.expanded:L.collapsed} ${Mr?L.entrance:""} ${Jt?L.hiding:""} ${Gt?L.serverConnected:""}`,onMouseDown:bl,children:[e.jsxs("div",{className:`${L.controlsContent} ${F?L.visible:L.hidden} ${rt&&rt.y<100?L.tooltipBelow:""} ${ur||gt?L.tooltipsHidden:""} ${ps?L.tooltipsInSession:""}`,ref:c=>{ln.current=c,c?.toggleAttribute("inert",!F)},role:"group","aria-label":"Feedback controls","aria-hidden":!F,onMouseEnter:jr,onMouseLeave:Sr,children:[e.jsxs("div",{className:`${L.buttonWrapper} ${rt&&rt.x<120?L.buttonWrapperAlignLeft:""}`,children:[e.jsx("button",{className:L.controlButton,onClick:c=>{c.stopPropagation(),xt(),Ss()},"data-active":Nt,"aria-label":Hr,"aria-pressed":Nt,tabIndex:An,children:e.jsx(na,{size:24,isPaused:Nt})}),e.jsxs("span",{className:L.buttonTooltip,children:[Hr,i&&e.jsx("span",{className:L.shortcut,children:"P"})]})]}),e.jsxs("div",{className:L.buttonWrapper,children:[e.jsx("button",{className:`${L.controlButton} ${Qt?"":L.light}`,onClick:c=>{c.stopPropagation(),xt(),Lt&&hs(!1),gt&&fn(!1),B&&Cs(),Pe?to():js()},"data-active":Pe,"aria-label":Yr,"aria-pressed":Pe,tabIndex:An,style:Pe&&nt?{color:"#f97316",background:"rgba(249, 115, 22, 0.25)"}:void 0,children:e.jsx(da,{size:21})}),e.jsxs("span",{className:L.buttonTooltip,children:[Yr,i&&e.jsx("span",{className:L.shortcut,children:"L"})]})]}),e.jsxs("div",{className:L.buttonWrapper,children:[e.jsx("button",{className:L.controlButton,onClick:c=>{c.stopPropagation(),xt(),sn(!Kt)},disabled:!oo||Pe,"aria-label":Xr,tabIndex:An,children:e.jsx(ta,{size:24,isOpen:Kt})}),e.jsxs("span",{className:L.buttonTooltip,children:[Xr,i&&e.jsx("span",{className:L.shortcut,children:"H"})]})]}),e.jsxs("div",{className:L.buttonWrapper,children:[e.jsx("button",{className:`${L.controlButton} ${j?L.statusShowing:""}`,onClick:c=>{c.stopPropagation(),xt(),Rs()},disabled:Ur||(Pe&&nt?Ce.length===0&&!se?.sections?.length:!oo&&Ft.length===0&&Ce.length===0&&!se?.sections?.length),"data-active":j,"aria-label":Qr,tabIndex:An,children:e.jsx(Zl,{size:24,copied:j,tint:Pe&&nt&&(Ce.length>0||se?.sections?.length)?"#f97316":void 0})}),e.jsxs("span",{className:L.buttonTooltip,children:[Ur?"No matching metadata":Qr,i&&e.jsx("span",{className:L.shortcut,children:"C"})]})]}),e.jsxs("div",{className:`${L.buttonWrapper} ${L.sendButtonWrapper} ${F&&Gt?L.sendButtonVisible:""}`,children:[e.jsxs("button",{className:`${L.controlButton} ${Y==="sent"||Y==="failed"?L.statusShowing:""}`,onClick:c=>{c.stopPropagation(),xt(),Is()},disabled:!oo||!Gt||Y==="sending","data-no-hover":Y==="sent"||Y==="failed",tabIndex:F&&Gt?0:-1,"aria-label":"Send Annotations","aria-hidden":!Gt,children:[e.jsx(ea,{size:24,state:Y}),oo&&Y==="idle"&&e.jsx("span",{className:L.buttonBadge,children:xe.length})]}),e.jsxs("span",{className:L.buttonTooltip,children:["Send Annotations",i&&e.jsx("span",{className:L.shortcut,children:"S"})]})]}),e.jsxs("div",{className:L.buttonWrapper,children:[e.jsx("button",{className:L.controlButton,onClick:c=>{c.stopPropagation(),xt(),Sn()},disabled:!oo&&Ft.length===0&&Ce.length===0&&!se?.sections?.length,"data-danger":!0,"aria-label":"Clear all",tabIndex:An,children:e.jsx(sa,{size:24})}),e.jsxs("span",{className:L.buttonTooltip,children:["Clear all",i&&e.jsx("span",{className:L.shortcut,children:"X"})]})]}),e.jsxs("div",{className:L.buttonWrapper,children:[e.jsx("button",{ref:Xt,"aria-label":"Settings","aria-expanded":gt,tabIndex:An,className:L.controlButton,onClick:c=>{c.stopPropagation(),xt(),Pe&&to(),te.current=!gt&&c.detail===0,fn(!gt)},children:e.jsx(oa,{size:24})}),A&&bn!=="disconnected"&&e.jsx("span",{className:`${L.mcpIndicator} ${L[bn]} ${gt?L.hidden:""}`,title:bn==="connected"?"MCP Connected":"MCP Connecting..."}),e.jsx("span",{className:L.buttonTooltip,children:"Settings"})]}),e.jsx("div",{className:L.divider}),e.jsx("div",{className:L.togglePlaceholder,"aria-hidden":"true"})]}),e.jsxs("div",{className:`${L.buttonWrapper} ${L.toggleWrapper} ${rt&&rt.y<100?L.tooltipBelow:""} ${!F||ur||gt?L.tooltipsHidden:""} ${ps?L.tooltipsInSession:""} ${rt&&typeof window<"u"&&rt.x>window.innerWidth-120?L.buttonWrapperAlignRight:""}`,onMouseEnter:jr,onMouseLeave:Sr,children:[e.jsx("button",{ref:Et,type:"button",className:`${L.toggleContent} ${F?L.expandedToggle:""}`,"aria-label":F?"Exit":"Start feedback mode","aria-expanded":F,"aria-keyshortcuts":i?"Meta+Shift+F Control+Shift+F":void 0,title:F?void 0:i?"Start feedback mode (⌘⇧F / Ctrl+Shift+F)":"Start feedback mode",onClick:c=>{if(wo.current){wo.current=!1,c.preventDefault();return}c.stopPropagation(),F?(xt(),Mo()):(c.currentTarget.blur(),Zt.current=c.detail===0,me(!0))},children:e.jsxs("span",{className:L.toggleIcon,children:[e.jsx(ma,{active:F}),To.length>0&&e.jsx("span",{className:`${L.badge} ${F?L.fadeOut:""} ${Mr?L.entrance:""}`,children:To.length})]})}),e.jsxs("span",{className:L.buttonTooltip,"aria-hidden":!F,children:["Exit",i&&e.jsx("span",{className:L.shortcut,children:"Esc"})]})]}),e.jsx(Dc,{visible:Pe&&F,activeType:En,onSelect:c=>{gn(En===c?null:c)},isDarkMode:Qt,sectionCount:se?.sections.length??0,onDetectSections:()=>{const c=Oc(),_=se?.sections??[],m=new Set(_.map(C=>C.selector)),g=c.filter(C=>!m.has(C.selector)),S=[..._,...g],k=[...se?.originalOrder??[],...g.map(C=>C.id)];Ut({sections:S,originalOrder:k,detectedAt:Date.now()})},placementCount:Ce.length,onClearPlacements:()=>{Io(Ce,se)},blankCanvas:nt,onBlankCanvasChange:c=>{const _={sections:[],originalOrder:[],detectedAt:Date.now()};c?(cs.current={rearrange:se,placements:Ce},Ut(yn.current.rearrange||_),tn(yn.current.placements),gn(null)):(yn.current={rearrange:se,placements:Ce},Ut(cs.current.rearrange||_),tn(cs.current.placements)),hr(c)},wireframePurpose:yt,onWireframePurposeChange:yo,Tooltip:$n,onDragStart:(c,_)=>{_.preventDefault();const m=X[c];let g=null,S=!1;const k=_.clientX,C=_.clientY,ee=_.target.closest("[data-feedback-toolbar]")?.getBoundingClientRect().top??window.innerHeight,ie=le=>{const be=le.clientX-k,Ie=le.clientY-C;if(!S&&(Math.abs(be)>4||Math.abs(Ie)>4)&&(S=!0,g=document.createElement("div"),g.className=`${E.dragPreview}${nt?` ${E.dragPreviewWireframe}`:""}`,dt.current?.appendChild(g)),!g)return;const Z=Math.max(0,ee-le.clientY),ue=Math.min(1,Z/180),ge=1-Math.pow(1-ue,2),Ae=28,st=20,wt=Math.min(140,m.width*.18),ye=Math.min(90,m.height*.18),he=Ae+(wt-Ae)*ge,We=st+(ye-st)*ge;g.style.width=`${he}px`,g.style.height=`${We}px`,g.style.left=`${le.clientX-he/2}px`,g.style.top=`${le.clientY-We/2}px`,g.style.opacity=`${.5+.5*ge}`,g.textContent=ge>.25?c:""},re=le=>{if(window.removeEventListener("mousemove",ie),window.removeEventListener("mouseup",re),g&&g.remove(),S){const be=m.width,Ie=m.height,Z=window.scrollY,ue=Math.max(0,le.clientX-be/2),ge=Math.max(0,le.clientY+Z-Ie/2),Ae={id:`dp-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,type:c,x:ue,y:ge,width:be,height:Ie,scrollY:Z,timestamp:Date.now()};tn(st=>[...st,Ae]),gn(null),qn.current=new Set,gr(st=>st+1)}};window.addEventListener("mousemove",ie),window.addEventListener("mouseup",re)}}),e.jsx(Ud,{settings:Ge,onSettingsChange:dl,isDarkMode:Qt,onToggleTheme:_l,isDevMode:ul,connectionStatus:bn,endpoint:A,onExited:ml,isOpen:F&&gt,toolbarNearBottom:!!rt&&rt.y<230,settingsPage:el,onSettingsPageChange:_r,onHideToolbar:fl})]})}),(Pe||pn)&&e.jsx("div",{className:`${E.blankCanvas} ${mr?E.visible:""} ${nl?E.gridActive:""}`,style:{"--canvas-opacity":fr},"data-feedback-toolbar":!0}),Pe&&nt&&mr&&e.jsxs("div",{className:E.wireframeNotice,"data-feedback-toolbar":!0,children:[e.jsxs("div",{className:E.wireframeOpacityRow,children:[e.jsx("span",{className:E.wireframeOpacityLabel,children:"Toggle Opacity"}),e.jsx("input",{type:"range",className:E.wireframeOpacitySlider,min:0,max:1,step:.01,value:fr,onChange:c=>tl(Number(c.target.value))})]}),e.jsxs("div",{className:E.wireframeNoticeTitleRow,children:[e.jsx("span",{className:E.wireframeNoticeTitle,children:"Wireframe Mode"}),e.jsx("span",{className:E.wireframeNoticeDivider}),e.jsx("button",{className:E.wireframeStartOver,onClick:()=>{Io(Ce,se),yn.current={rearrange:null,placements:[]},yo(""),Uo(t)},children:"Start Over"})]}),"Drag components onto the canvas.",e.jsx("br",{}),"Copied output will only include the wireframed layout."]}),(Pe||pn)&&e.jsx(Ec,{placements:Ce,onChange:tn,activeComponent:pn?null:En,onActiveComponentChange:gn,isDarkMode:Qt,exiting:pn,onInteractionChange:ol,passthrough:!En,extraSnapRects:se?.sections.map(c=>c.currentRect),deselectSignal:sl,clearingPlacements:In,wireframe:nt,onSelectionChange:(c,_)=>{qn.current=c,_||(xo.current=new Set,il(m=>m+1))},onDragMove:(c,_)=>{const m=xo.current;if(!(!m.size||!se)){if(!Ot.current){Ot.current=new Map;for(const g of se.sections)m.has(g.id)&&Ot.current.set(g.id,{x:g.currentRect.x,y:g.currentRect.y})}for(const g of se.sections){if(!m.has(g.id)||!Ot.current.get(g.id))continue;const k=dt.current?.querySelector(`[data-rearrange-section="${g.id}"]`);k&&(k.style.transform=`translate(${c}px, ${_}px)`)}}},onDragEnd:(c,_,m)=>{const g=xo.current,S=Ot.current;if(Ot.current=null,!(!g.size||!se||!S)){for(const k of g){const C=dt.current?.querySelector(`[data-rearrange-section="${k}"]`);C&&(C.style.transform="")}m&&Ut(k=>k&&{...k,sections:k.sections.map(C=>{const W=S.get(C.id);return W?{...C,currentRect:{...C.currentRect,x:Math.max(0,W.x+c),y:Math.max(0,W.y+_)}}:C})})}}}),(Pe||pn)&&se&&e.jsx(zc,{rearrangeState:se,onChange:Ut,isDarkMode:Qt,exiting:pn,blankCanvas:nt,extraSnapRects:Ce.map(c=>({x:c.x,y:c.y,width:c.width,height:c.height})),clearing:se===Nn,deselectSignal:rl,onSelectionChange:(c,_)=>{xo.current=c,_||(qn.current=new Set,gr(m=>m+1))},onDragMove:(c,_)=>{const m=qn.current;if(m.size){if(!Ot.current){Ot.current=new Map;for(const g of Ce)m.has(g.id)&&Ot.current.set(g.id,{x:g.x,y:g.y})}for(const g of m){const S=dt.current?.querySelector(`[data-design-placement="${g}"]`);S&&(S.style.transform=`translate(${c}px, ${_}px)`)}}},onDragEnd:(c,_,m)=>{const g=qn.current,S=Ot.current;if(Ot.current=null,!(!g.size||!S)){for(const k of g){const C=dt.current?.querySelector(`[data-design-placement="${k}"]`);C&&(C.style.transform="")}m&&tn(k=>k.map(C=>{const W=S.get(C.id);return W?{...C,x:Math.max(0,W.x+c),y:Math.max(0,W.y+_)}:C}))}}}),e.jsx("canvas",{ref:fs,className:`${L.drawCanvas} ${Lt?L.active:""}`,"aria-hidden":"true",style:{opacity:So?1:0,transition:"opacity 0.15s ease"},"data-feedback-toolbar":!0}),e.jsx("div",{className:L.markersLayer,"data-feedback-toolbar":!0,children:Or.filter(({annotation:c})=>!c.isFixed).map(({annotation:c,index:_,pending:m},g,S)=>e.jsx(vi,{annotation:c,pending:m,globalIndex:_,layerIndex:g,layerSize:S.length,isExiting:m?Tt:ce,isClearing:ke.current.has(c.id),isAnimated:vn.current.has(c.id),isNew:Wt.current===c.id,onEnterComplete:Ir,isHovered:!ce&&Be===c.id,isRemoving:cn.has(c.id),onRemoveComplete:vs,isEditingAny:!!J,renumberFrom:qe,markerClickBehavior:Ge.markerClickBehavior,onHoverEnter:Fr,onHoverLeave:Wr,onClick:zr,onContextMenu:Ro},vo.current.get(c.id)??c.id))}),e.jsx("div",{className:L.fixedMarkersLayer,"data-feedback-toolbar":!0,children:Or.filter(({annotation:c})=>c.isFixed).map(({annotation:c,index:_,pending:m},g,S)=>e.jsx(vi,{annotation:c,pending:m,globalIndex:_,layerIndex:g,layerSize:S.length,isExiting:m?Tt:ce,isClearing:ke.current.has(c.id),isAnimated:vn.current.has(c.id),isNew:Wt.current===c.id,onEnterComplete:Ir,isHovered:!ce&&Be===c.id,isRemoving:cn.has(c.id),onRemoveComplete:vs,isEditingAny:!!J,renumberFrom:qe,markerClickBehavior:Ge.markerClickBehavior,onHoverEnter:Fr,onHoverLeave:Wr,onClick:zr,onContextMenu:Ro},vo.current.get(c.id)??c.id))}),F&&De&&!B&&!J&&!ar&&!on&&e.jsx(Qd,{x:He.x,y:He.y,elementName:De.elementName,reactComponents:De.reactComponents}),F&&e.jsxs("div",{className:L.overlay,"data-feedback-toolbar":!0,style:B||J?{zIndex:"inherit"}:void 0,children:[De?.rect&&!B&&!ar&&!on&&e.jsx("div",{className:`${L.hoverHighlight} ${L.enter}`,style:{left:De.rect.left,top:De.rect.top,width:De.rect.width,height:De.rect.height,borderColor:"color-mix(in srgb, var(--agentation-color-accent) 50%, transparent)",backgroundColor:"color-mix(in srgb, var(--agentation-color-accent) 4%, transparent)",...De.isPiercing?{borderStyle:"dashed"}:{}}}),Mt.filter(c=>c.element.isConnected).map((c,_)=>{const m=ct(c.element),g=Mt.length>1;return e.jsx("div",{className:g?L.multiSelectOutline:L.singleSelectOutline,style:{position:"fixed",left:m.left,top:m.top,width:m.width,height:m.height,...g?{}:{borderColor:"color-mix(in srgb, var(--agentation-color-accent) 60%, transparent)",backgroundColor:"color-mix(in srgb, var(--agentation-color-accent) 5%, transparent)"}}},_)}),Be&&!B&&(()=>{const c=xe.find(S=>S.id===Be);if(!c?.boundingBox)return null;if(c.elementBoundingBoxes?.length)return je.length>0?je.filter(S=>S.isConnected).map((S,k)=>{const C=ct(S);return e.jsx("div",{className:`${L.multiSelectOutline} ${L.enter}`,style:{left:C.left,top:C.top,width:C.width,height:C.height}},`hover-outline-live-${k}`)}):c.elementBoundingBoxes.map((S,k)=>e.jsx("div",{className:`${L.multiSelectOutline} ${L.enter}`,style:{left:S.x,top:S.y-mn,width:S.width,height:S.height}},`hover-outline-${k}`));const _=Ke&&Ke.isConnected?ct(Ke):null,m=_?{x:_.left,y:_.top,width:_.width,height:_.height}:{x:c.boundingBox.x,y:c.isFixed?c.boundingBox.y:c.boundingBox.y-mn,width:c.boundingBox.width,height:c.boundingBox.height},g=c.isMultiSelect;return e.jsx("div",{className:`${g?L.multiSelectOutline:L.singleSelectOutline} ${L.enter}`,style:{left:m.x,top:m.y,width:m.width,height:m.height,...g?{}:{borderColor:"color-mix(in srgb, var(--agentation-color-accent) 60%, transparent)",backgroundColor:"color-mix(in srgb, var(--agentation-color-accent) 5%, transparent)"}}})})(),B&&e.jsxs(e.Fragment,{children:[B.multiSelectElements?.length?B.multiSelectElements.filter(c=>c.isConnected).map((c,_)=>{const m=ct(c);return e.jsx("div",{className:`${L.multiSelectOutline} ${Tt?L.exit:L.enter}`,style:{left:m.left,top:m.top,width:m.width,height:m.height}},`pending-multi-${_}`)}):B.targetElement&&B.targetElement.isConnected?(()=>{const c=ct(B.targetElement);return e.jsx("div",{className:`${L.singleSelectOutline} ${Tt?L.exit:L.enter}`,style:{left:c.left,top:c.top,width:c.width,height:c.height,borderColor:"color-mix(in srgb, var(--agentation-color-accent) 60%, transparent)",backgroundColor:"color-mix(in srgb, var(--agentation-color-accent) 5%, transparent)"}})})():B.boundingBox&&e.jsx("div",{className:`${B.isMultiSelect?L.multiSelectOutline:L.singleSelectOutline} ${Tt?L.exit:L.enter}`,style:{left:B.boundingBox.x,top:B.boundingBox.y-mn,width:B.boundingBox.width,height:B.boundingBox.height,...B.isMultiSelect?{}:{borderColor:"color-mix(in srgb, var(--agentation-color-accent) 60%, transparent)",backgroundColor:"color-mix(in srgb, var(--agentation-color-accent) 5%, transparent)"}}}),(()=>{const c=Lo(B)??B,_=c.x,m=c.isFixed?c.y:c.y-mn;return e.jsx(e.Fragment,{children:e.jsx(tr,{ref:ws,element:B.element,selectedText:B.selectedText,allowEmpty:typeof h=="object"&&!!B.attributes?.[h.attribute],onOpenSource:d&&B.sourceFile?()=>d(B.sourceFile):void 0,computedStyles:B.computedStylesObj,placeholder:typeof h=="object"&&B.attributes?.[h.attribute]?"Add a note (optional)":B.element==="Area selection"?"What should change in this area?":B.isMultiSelect?"Feedback for this group of elements...":"What should change?",onSubmit:pl,onExitComplete:Ms,onCancel:Cs,isExiting:Tt,lightMode:!Qt,accentColor:B.isMultiSelect?"var(--agentation-color-green)":"var(--agentation-color-accent)",style:{left:Math.max(160,Math.min(window.innerWidth-160,_/100*window.innerWidth)),...m>window.innerHeight-290?{bottom:window.innerHeight-m+20}:{top:m+20}}},B.id)})})()]}),J&&e.jsx(e.Fragment,{children:J.elementBoundingBoxes?.length?Xn.length>0?Xn.filter(c=>c.isConnected).map((c,_)=>{const m=ct(c);return e.jsx("div",{className:`${L.multiSelectOutline} ${L.enter}`,style:{left:m.left,top:m.top,width:m.width,height:m.height}},`edit-multi-live-${_}`)}):J.elementBoundingBoxes.map((c,_)=>e.jsx("div",{className:`${L.multiSelectOutline} ${L.enter}`,style:{left:c.x,top:c.y-mn,width:c.width,height:c.height}},`edit-multi-${_}`)):(()=>{const c=At&&At.isConnected?ct(At):null,_=c?{x:c.left,y:c.top,width:c.width,height:c.height}:J.boundingBox?{x:J.boundingBox.x,y:J.isFixed?J.boundingBox.y:J.boundingBox.y-mn,width:J.boundingBox.width,height:J.boundingBox.height}:null;return _?e.jsx("div",{className:`${J.isMultiSelect?L.multiSelectOutline:L.singleSelectOutline} ${L.enter}`,style:{left:_.x,top:_.y,width:_.width,height:_.height,...J.isMultiSelect?{}:{borderColor:"color-mix(in srgb, var(--agentation-color-accent) 60%, transparent)",backgroundColor:"color-mix(in srgb, var(--agentation-color-accent) 5%, transparent)"}}}):null})()}),on&&e.jsxs(e.Fragment,{children:[e.jsx("div",{ref:Jn,className:L.dragSelection}),e.jsx("div",{ref:Pn,className:L.highlightsContainer})]})]}),e.jsx(Od,{ref:jo,annotation:Bt?Lo(Bt)??J:null,editing:!!J,exiting:kn,restorePreview:hn,scrollY:mn,lightMode:!Qt,onExited:xl,editorProps:Bt?{element:Bt.element,selectedText:Bt.selectedText,allowEmpty:typeof h=="object"&&!!Bt.attributes?.[h.attribute],onOpenSource:d&&Bt.sourceFile?()=>d(Bt.sourceFile):void 0,computedStyles:Hl(Bt.computedStyles),placeholder:"Edit your feedback...",initialValue:Bt.comment,submitLabel:"Save",onSubmit:gl,onCancel:yl,onDelete:()=>$s(Bt.id),accentColor:Bt.isMultiSelect?"var(--agentation-color-green)":"var(--agentation-color-accent)"}:void 0})]})]})}function Mi(t){const n=t.querySelectorAll("button[aria-expanded]");for(const o of n){const s=o.getAttribute("aria-expanded")==="false";s&&o.tabIndex!==-1&&(o.tabIndex=-1),!s&&o.tabIndex===-1&&o.removeAttribute("tabindex")}}function o_({channel:t}){const n=t==="beta"?"Syntax Beta":"Syntax Dev";return l.useEffect(()=>{if(typeof MutationObserver>"u")return;let o=null;const s=()=>{const a=document.querySelector("agentation-toolbar")?.shadowRoot;return a?(Mi(a),o=new MutationObserver(()=>Mi(a)),o.observe(a,{subtree:!0,childList:!0,attributes:!0,attributeFilter:["aria-expanded"]}),!0):!1};if(s())return()=>o?.disconnect();let r=0;const i=window.setInterval(()=>{r+=1,(s()||r>=40)&&window.clearInterval(i)},250);return()=>{window.clearInterval(i),o?.disconnect()}},[]),e.jsx(Kd,{useHashLocation:!0,appName:n})}export{o_ as default,Mi as syncAgentationTabStops};
