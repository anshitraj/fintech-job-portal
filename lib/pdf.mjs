import { NodeCompiler } from "@myriaddreamin/typst-ts-node-compiler";
import { normalizeDates } from "./resume-playbook.ts";
import { empty, labels } from "./resume.ts";
import { contactLines, orderFor, formatOf } from "./resume-design.ts";
// Candidate data is always passed via sys.inputs, never as Typst source.
const template = String.raw`
#let cv = sys.inputs
#let classic = cv.format == "classic"
#let technical = cv.format == "technical"
#let project = cv.format == "projects"
#let compact = cv.format == "compact"
#let accent = if technical {rgb("#143c67")} else {black}
#let serif = ("Times New Roman", "Liberation Serif", "Libertinus Serif")
#let sans = ("Arial", "Liberation Sans", "DejaVu Sans", "Libertinus Serif")
#let room = float(cv.space)
#let body-size = float(cv.size)*1pt
#let gap = room*1pt
#set text(font: if classic or project {serif} else {sans}, size: body-size, fill: black, hyphenate: false, ligatures: false)
#set par(leading: if compact {0.43em + gap*.08} else {0.49em + gap*.09}, spacing: 0.35em, linebreaks:"optimized")
#set page(paper: "a4", margin: (x: 12.7mm + .65mm*room, y:12.7mm + .4mm*room),
 header:context {
  let n=counter(page).get().first()
  if n>1 {
   text(size:10pt, weight:"bold", fill:accent, cv.name)
   h(1fr)
   text(size:10pt, fill:accent,"Page "+str(n))
  }
 })
#block(width:100%)[
 #set align(if classic {center} else {left})
 #text(size: (if compact {18} else if classic {23} else {21})*1pt, weight:"bold",fill:accent,cv.name)
 #if cv.title!="" {v(2pt+gap);text(size:11.5pt,cv.title)}
 #for row in json(bytes(cv.contacts)) {
   v(2.7pt+gap*.45)
   for (i,pair) in row.enumerate(){
     if i>0 {text(size:10pt,"   |   ")}
     let (label,dest)=pair
     let caption=text(size:if classic {10.7pt} else {10pt},label)
     if dest!="" {link(dest,caption)} else {caption}
   }
 }
]
#let bullet-copy(raw) = {
  let parts = raw.split(" ")
  if parts.len() < 7 {return raw}
  let tail = parts.slice(-3)
  if tail.join(" ").len() > 30 {return raw}
  parts.slice(0,-3).join(" ")+" "+tail.join("\u{a0}")
}
#let item = regex("^[•*–▪◦‣∙·●—-] +")
#for (key,label) in json(bytes(cv.order)) {
 let value = cv.at(key)
 if value!="" {
  block(sticky:true,above:(if compact {6pt} else {8pt})+gap*2.2,below:3pt+gap,width:100%,stroke:(bottom:if project {none} else {0.55pt+accent}),inset:(top:gap*.5,bottom:1.8pt+gap*.5))[
    #text(fill:accent,weight:"bold",size:if project {14pt} else {11.5pt},tracking:0.45pt,if project {label} else {upper(label)})
    #if project {h(6pt);box(width:1fr, line(length:100%,stroke:.45pt+black))}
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
    block(sticky:cv.grouped=="yes" and precedes-bullet,above:2pt+gap,below:2pt+gap,inset:(top:gap*.55,bottom:1pt+gap*.45),breakable:line.len()>650)[#grid(columns:(12pt,1fr),[•],text(bullet-copy(line.replace(item, ""))))]
   } else if right-date {
    block(sticky:i+1 < lines.len(),inset:(top:gap,bottom:1pt+gap*.6),above:5pt+gap,below:2pt+gap*.5,width:100%)[#text(weight:"bold",parts.first())#if parts.len()>2 {text(" | " + parts.slice(1,-1).join(" | "))}#h(1fr)#text(size:10pt,parts.last())]
   } else {
    if key=="skills" and line.contains(":") and line.split(":").first().len() < 35 {
      block(above:2pt+gap,below:2pt+gap)[#text(weight:"bold",line.split(":").first()+":")#text(line.split(":").slice(1).join(":"))]
    } else {
    block(sticky:precedes-bullet or (key=="experience" and not new-entry and i+1 < lines.len()),inset:(top:gap*.4,bottom:1pt+gap*.6),above:if heading and new-entry {4pt+gap} else {2pt+gap*.5},below:2pt+gap*.5)[#if heading and parts.len()>1 {text(weight:"bold",parts.first());text(" | "+parts.slice(1).join(" | "))} else {text(weight:if heading {"bold"} else {"regular"},line)}]
    }
   }
  }
 }
}
#context [#metadata(here().position().y.pt()) <resume-end>]
`;

// Try the most generous spacing first. Even the smallest setting uses 10 pt
// body type and half-inch margins. The compiled document is the source of truth.
const styles = [
  { size: "12", space: "3.6" },
  { size: "11.5", space: "3" },
  { size: "11.5", space: "2.6" },
  { size: "11", space: "2.2" },
  { size: "11", space: "1.8" },
  { size: "11", space: "1.4" },
  { size: "10.5", space: "1" },
  { size: "10.5", space: "0.7" },
  { size: "10", space: "0" },
];
export function typesetter(
  layout = "experience",
  selected = "classic",
  includeSummary = layout !== "education",
) {
  const format = formatOf(selected);
  const compiler = NodeCompiler.create();
  const order = JSON.stringify(orderFor(layout, format).map((k) => [k, labels[k]]));
  function measure(data, style, grouped = "no") {
    const built = compiler.compile({
      mainFileContent: template,
      inputs: {
        ...empty,
        ...data,
        summary: includeSummary ? data.summary || "" : "",
        contacts: JSON.stringify(contactLines({ ...empty, ...data })),
        format,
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
    const bottom = Number(compiler.query(doc, { selector: "<resume-end>", field: "value" })[0]);
    const fill = Math.max(0, Math.min(100, Math.round(((bottom - 36) / 770) * 100)));
    return {
      pages: doc.numOfPages,
      size: Number(style.size),
      fill,
      render: () => compiler.pdf(doc),
    };
  }
  return {
    fit(data, maxPages = 1) {
      let shortest;
      let secondPage;
      for (const style of styles) {
        const result = measure(data, style);
        if (result.pages === 1) {
          // Use the real end position on A4. Increase spacing only within
          // readable limits, retaining the last one-page proof if wrapping changes.
          let best = result;
          let low = Number(style.space),
            high = Math.min(4.9, low + 1.8);
          for (let i = 0; i < 4 && best.fill < 97 && high - low > 0.12; i++) {
            const space = i === 0 ? high : (low + high) / 2;
            const candidate = measure(data, { ...style, space: String(space) });
            if (candidate.pages === 1) {
              low = space;
              if (candidate.fill > best.fill) best = candidate;
            } else high = space;
          }
          return best;
        }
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
