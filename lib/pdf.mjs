import { NodeCompiler } from "@myriaddreamin/typst-ts-node-compiler";
// Candidate text is data only. The compiler never evaluates it as markup.
const template = String.raw`
#let cv = sys.inputs
#set page(paper: "a4", margin: (x: 18mm, y: 15mm))
#set text(font: ("Arial", "Liberation Sans", "Libertinus Serif"), size: 10.4pt, fill: rgb("#162133"))
#set par(leading: 0.68em, spacing: 0.7em)
#let accent = rgb("#184c90")
#text(size: 21pt, weight: "bold", cv.name)
#v(1pt)
#text(size:9pt, fill:accent, (cv.email,cv.phone,cv.location,cv.link).filter(s=>s!="").join("   |   "))
#for (key, label) in (("summary","Profile"),("skills","Skills"),("experience","Experience"),("projects","Selected projects"),("education","Education")) {
 let value=cv.at(key)
 if value!="" {
  block(sticky:true,above:12pt,below:5pt,width:100%,stroke:(bottom:0.5pt+accent),inset:(bottom:4pt))[
    #text(fill:accent,weight:"bold",size:10pt,upper(label))
  ]
  for line in value.split("\n") {
    let line=line.trim()
    if line=="" {v(3pt)}
    else if line.starts-with(regex("^[•*–-] ")) {
     block(above:3pt,below:3pt)[#grid(columns:(12pt,1fr),[•],text(line.replace(regex("^[•*–-] "), "")))]
    } else {
     block(above:4pt,below:3pt)[#text(weight:if line.ends-with(":") {"bold"} else {"regular"},line)]
    }
  }
 }
}
`;
export function pdf(data) {
  const compiler = NodeCompiler.create();
  return compiler.pdf({ mainFileContent: template, inputs: data });
}
