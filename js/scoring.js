window.CCScore={
  // Accuracy: closeness to the validated optimum. Extra actions reduce accuracy.
  accuracy(actual,optimal){
    const a=Math.max(0,Number(actual)||0), p=Math.max(1,Number(optimal)||1);
    return Math.max(0,Math.min(100,100-(Math.max(0,a-p)/p)*100));
  },
  // Locked efficiency rule: optimal actions divided by actual actions.
  eff(actual,optimal){
    const a=Math.max(1,Number(actual)||1), p=Math.max(1,Number(optimal)||1);
    return Math.max(0,Math.min(100,(p/a)*100));
  },
  timeEfficiency(timeLeftSec,allottedSec){
    return Math.max(0,Math.min(100,(timeLeftSec/Math.max(1,allottedSec))*100));
  },
  // Locked weighting: Accuracy 70% + Efficiency 30%.
  round(a,e){return Math.round(a*.7+e*.3)},
  rank(score){
    if(score>=95)return "S";
    if(score>=85)return "A";
    if(score>=70)return "B";
    if(score>=50)return "C";
    return "D";
  },
  final(s){
    const keys=["warehouse","power","automaton","grand","championship"].filter(k=>s[k]!=null);
    if(!keys.length)return 0;
    return Math.round(keys.reduce((sum,k)=>sum+s[k],0)/keys.length);
  }
};