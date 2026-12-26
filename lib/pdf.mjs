import { NodeCompiler } from "@myriaddreamin/typst-ts-node-compiler";
import { normalizeDates } from "./resume-playbook.ts";
import { empty, labels, orderedSections } from "./resume.ts";
// Candidate data is always passed via sys.inputs, never as Typst source.
const template = String.raw`
#let cv = sys.inputs
#let accent = rgb("#163e70")
#let room = float(cv.space)
#let body-size = float(cv.size)*1pt
#let gap = room*1pt
#let body = black
#set text(font: ("Arial", "Liberation Sans", "Libertinus Serif"), size: body-size, fill: body, hyphenate: false, ligatures: false)
#set par(leading: 0.49em + gap*.09, spacing: 0.35em)
#set page(paper: "a4", margin: (x: 12.7mm + 1.6mm*room, y:12.7mm + 1mm*room),
 header:context {
  let n=counter(page).get().first()
  if n>1 {
   text(size:10pt, weight:"bold", fill:accent, cv.name)
   h(1fr)
   text(size:10pt, fill:accent,"Page "+str(n))
  }
 })
#text(size: (19+room)*1pt, weight: "bold", cv.name)
#v(2pt+gap)
#if cv.title!="" {text(size:11.5pt, cv.title); v(2pt+gap)}
#text(size:10pt, (cv.location,cv.email,cv.phone).filter(s=>s!="").join("  |  "))
#if cv.link!="" {v(2pt); text(size:10pt,cv.link)}
#let item = regex("^[•*–▪◦‣∙·●—-] +")
#for (key,label) in json(bytes(cv.order)) {
 let value = cv.at(key)
 if value!="" {
  block(sticky:true,above:9pt+gap*2.5,below:4pt+gap,width:100%,stroke:(bottom:0.55pt+accent),inset:(top:gap*.6,bottom:2pt+gap*.65))[
    #text(fill:accent,weight:"bold",size:11.5pt,upper(label))
  ]
  let lines = value.split("\n").map(l=>l.trim()).filter(l=>l!="")
  for (i,line) in lines.enumerate() {
   let is-bullet = line.starts-with(item)
   let precedes-bullet = i+1 < lines.len() and lines.at(i+1).starts-with(item)
   let new-entry = i==0 or lines.at(i - 1).starts-with(item)
   let dated = line.contains(regex("(?:19|20)[0-9]{2}"))
   let has-range = dated and line.contains(" | ") and line.contains(" to ")
   let heading = key in ("experience","projects","education","additional") and not is-bullet and (has-range or (new-entry and precedes-bullet) or line.ends-with(":") or (dated and (new-entry or key=="education"))) and line.len() < 165
   let parts = line.split(" | ")
   let right-date = heading and parts.len()>1 and parts.last().contains(regex("(?:19|20)[0-9]{2}"))
   if is-bullet {
    block(sticky:cv.grouped=="yes" and precedes-bullet,above:2pt+gap,below:2pt+gap,inset:(top:gap*.55,bottom:1pt+gap*.45),breakable:line.len()>650)[#grid(columns:(12pt,1fr),[•],text(line.replace(item, "")))]
   } else if right-date {
    block(sticky:i+1 < lines.len(),inset:(top:gap,bottom:1pt+gap*.6),above:5pt+gap,below:2pt+gap*.5,width:100%)[#text(weight:"bold",parts.first())#if parts.len()>2 {text(" | " + parts.slice(1,-1).join(" | "))}#h(1fr)#text(size:10pt,parts.last())]
   } else {
    block(sticky:precedes-bullet or (key=="experience" and not new-entry and i+1 < lines.len()),inset:(top:gap*.4,bottom:1pt+gap*.6),above:if heading and new-entry {4pt+gap} else {2pt+gap*.5},below:2pt+gap*.5)[#if heading and parts.len()>1 {text(weight:"bold",parts.first());text(" | "+parts.slice(1).join(" | "))} else {text(weight:if heading {"bold"} else {"regular"},line)}]
   }
  }
 }
}
`;

// Try the most generous spacing first. Even the smallest setting uses 10 pt
// body type and half-inch margins. The compiled document is the source of truth.
const styles = [
  { size: "11.5", space: "3" },
  { size: "11", space: "2.2" },
  { size: "11", space: "1.5" },
  { size: "10.5", space: "0.7" },
  { size: "10", space: "0" },
];
export function typesetter(layout = "experience") {
  const compiler = NodeCompiler.create();
  const order = JSON.stringify(orderedSections(layout).map((k) => [k, labels[k]]));
  function measure(data, style, grouped = "no") {
    const built = compiler.compile({
      mainFileContent: template,
      inputs: {
        ...empty,
        ...data,
        experience: normalizeDates(data.experience ?? ""),
        education: normalizeDates(data.education ?? ""),
        projects: normalizeDates(data.projects ?? ""),
        order,
        grouped,
        ...style,
      },
    });
    const doc = built.result;
    if (!doc) throw Error("Resume layout failed.");
    return { pages: doc.numOfPages, size: Number(style.size), render: () => compiler.pdf(doc) };
  }
  return {
    fit(data, maxPages = 1) {
      let shortest;
      let secondPage;
      for (const style of styles) {
        const result = measure(data, style);
        if (result.pages === 1) return result;
        if (result.pages === 2 && maxPages === 2 && !secondPage) {
          const grouped = measure(data, style, "yes");
          secondPage = grouped.pages <= maxPages ? grouped : result;
        }
        if (!shortest || result.pages < shortest.pages) shortest = result;
      }
      if (!shortest) throw Error("No available layout");
      return secondPage ?? shortest;
    },
    compactCount(data) {
      return measure(data, styles.at(-1)).pages;
    },
  };
}
export function pdf(data) {
  const result = typesetter().fit(data);
  if (result.pages > 1) throw Error("Resume exceeds one page.");
  return result.render();
}
