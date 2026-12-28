/* Daily Ledger sales accounting: cash sales are recognized on sale date;
   credit-sale allocations are recognized on the ledger posting date. */
(function(){
  const num=value=>Number.isFinite(Number(value))?Number(value):0;
  const round=window.KSMoney.round;
  function dateKey(value){
    if(!value)return "";
    if(typeof value.toDate==="function")value=value.toDate();
    if(value instanceof Date&&!Number.isNaN(value.getTime()))return value.getFullYear()+"-"+String(value.getMonth()+1).padStart(2,"0")+"-"+String(value.getDate()).padStart(2,"0");
    const text=String(value).trim();
    if(/^\d{4}-\d{2}-\d{2}$/.test(text))return text;
    if(/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(text)){const [day,month,year]=text.split(/[-/]/);return year+"-"+month+"-"+day;}
    const iso=text.match(/^(\d{4}-\d{2}-\d{2})T/);
    return iso?iso[1]:"";
  }
  window.buildDailySalesAccounting=function(date,sales,creditBookEntries){
    const rows=Array.isArray(sales)?sales:[];
    const entries=Array.isArray(creditBookEntries)?creditBookEntries:[];
    const cashSales=rows.filter(s=>dateKey(s.date)===date&&String(s.status||"").toLowerCase()==="paid"&&!s.fromCredit);
    const saleById=new Map(rows.filter(s=>s&&s.id).map(s=>[String(s.id),s]));
    const seenPayments=new Set(),creditCollections=[];
    entries.filter(e=>e&&e.kind==="payment"&&Array.isArray(e.allocations)&&e.allocations.length)
      .filter(e=>dateKey(e.ledgerPostedDate||e.date)===date&&e.ledgerPosted!==false&&!e.ledgerPostingPending)
      .forEach(payment=>{
        const paymentId=String(payment.paymentId||payment.id||"");
        if(paymentId&&seenPayments.has(paymentId))return;
        if(paymentId)seenPayments.add(paymentId);
        payment.allocations.forEach((allocation,index)=>{
          const sale=saleById.get(String(allocation.saleId||""));
          const amount=round(allocation.amount);
          const total=round(sale&&sale.total);
          if(!sale||amount<=0||total<=0)return;
          // Match the posted split. Legacy entries have no snapshot and keep the old calculation.
          const line=payment.ledgerComponents?.[index];
          const saved=line && line.saleId===allocation.saleId && line.amount===amount &&
            (line.priorPaid===undefined || line.priorPaid===round(allocation.priorPaid??0)) &&
            [line.investment,line.gst,line.profit].every(n=>Number.isFinite(n)&&window.KSMoney.valid(n)) &&
            line.investment>=0 && line.gst>=0 && round(line.investment+line.gst+line.profit)===amount;
          const investment=saved?line.investment:window.KSMoney.share(sale.cost,allocation,sale);
          const gst=saved?line.gst:window.KSMoney.share(sale.gstAmount,allocation,sale);
          const profit=round(amount-investment-gst);
          creditCollections.push({
            paymentId,paymentDate:dateKey(payment.ledgerPostedDate||payment.date),
            time:payment.time||"",customer:payment.customerName||sale.customer||"",
            product:sale.product||sale.item||"Item",saleId:String(sale.id),
            amount,investment,gst,profit
          });
        });
      });
    const sum=(items,key)=>round(items.reduce((total,item)=>total+num(item[key]),0));
    const cashProfit=sum(cashSales,"profit"),cashInvestment=sum(cashSales,"cost"),cashGst=sum(cashSales,"gstAmount");
    const creditProfit=sum(creditCollections,"profit"),creditInvestment=sum(creditCollections,"investment"),creditGst=sum(creditCollections,"gst");
    return {
      cashSales,creditCollections,
      cashProfit,creditProfit,cashInvestment,creditInvestment,cashGst,creditGst,
      profit:round(cashProfit+creditProfit),
      investment:round(cashInvestment+creditInvestment),
      gst:round(cashGst+creditGst),
      creditCollected:sum(creditCollections,"amount")
    };
  };
})();