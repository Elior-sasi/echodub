// Stable page addresses, shared by the site and by the build that writes a page per title and person for search engines.
function slugBase(t){return String(t||"").normalize("NFKD").replace(/\p{M}/gu,"").replace(/[׳״'"`’]/g,"").replace(/[^\p{L}\p{N}]+/gu,"-").replace(/^-+|-+$/g,"").toLowerCase()||"x"}
function nameSlug(n){return slugBase(n)}
function buildSlugs(prods){const used=new Map();for(const p of prods){const s=slugBase(p.title)+(p.y1?"-"+p.y1:"");let k=s,i=2;while(used.has(k))k=s+"-"+i++;used.set(k,p);p.slug=k}/* a title renamed to its official name keeps its old address */for(const p of prods)for(const a of p.aka||[]){const k=slugBase(a)+(p.y1?"-"+p.y1:"");if(!used.has(k))used.set(k,p)}return used}
if(typeof module!=="undefined")module.exports={slugBase,nameSlug,buildSlugs};
