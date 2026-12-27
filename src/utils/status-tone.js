// Colour of a headline figure. Green only when the target is met; undecided results stay neutral.
const tones={pass:'stat-pass',near:'stat-near',low:'stat-attention'};
export function statusTone(result,status){
 return result?.partial||!Number.isFinite(result?.value)?'':tones[status?.key]??'';
}
