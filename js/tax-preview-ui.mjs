import {currencies,places,money,preview} from "./tax-preview.mjs";
const panel=document.getElementById("ksTaxPreview");
const field=id=>panel.querySelector("#"+id);
const currency=field("previewCurrency");
for (const code of currencies) currency.add(new Option(code,code));
function display() {
  const output=field("previewResult");
  try {
    const code=currency.value;
    field("previewPrecision").textContent=code+" uses "+places(code)+" decimal places. No currency conversion is applied.";
    const result=preview({amount:field("previewPrice").value.trim(),currency:code,mode:field("previewMode").value,
      rates:[field("previewRate1").value.trim(),field("previewRate2").value.trim()]});
    const format=value=>money(code,value,field("previewLocale").value);
    const name=field("previewName").value.trim()||"Tax";
    const rows=[["Before tax",result.net],[name+" A",result.parts[0]],[name+" B",result.parts[1]],
      ["Total tax",result.tax],["Total price",result.total]];
    output.replaceChildren();
    for(const [label,value] of rows){
      const row=document.createElement("div");
      const amount=document.createElement("strong");
      amount.textContent=format(value);
      row.append(document.createTextNode(label),amount);
      output.append(row);
    }
  } catch(error) {output.textContent=error.message;}
}
panel.addEventListener("input",display);
display();
