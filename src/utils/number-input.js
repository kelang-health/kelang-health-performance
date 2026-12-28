// Scrolling the page with the pointer over a focused number box would silently change its value.
export function guardNumberInputs(root=document){
 root.addEventListener('wheel',event=>{
  const input=event.target;
  if(input?.type==='number'&&input===root.activeElement)input.blur();
 },{passive:true,capture:true});
 root.addEventListener('keydown',event=>{
  if((event.key==='ArrowUp'||event.key==='ArrowDown')&&event.target.dataset?.spendingItem)event.preventDefault();
 });
}
