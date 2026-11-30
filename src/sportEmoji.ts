// Presentation only: keep the source sport and course names unchanged.
// Related sports share a representative emoji when no dedicated one exists.
const sportEmojis:readonly (readonly [RegExp,string])[]=[
 [/수구/,'🤽'],
 [/수영|스위밍|아쿠아/,'🏊'],
 [/탁구/,'🏓'],
 [/배드민턴/,'🏸'],
 [/테니스|스쿼시/,'🎾'],
 [/농구/,'🏀'],
 [/축구/,'⚽'],
 [/골프/,'⛳'],
 [/당구/,'🎱'],
 [/스케이트/,'⛸️'],
 [/승마/,'🏇'],
 [/사이클|스피닝|바이크/,'🚴'],
 [/검도|태권도|유도/,'🥋'],
 [/발레/,'🩰'],
 [/댄스|댄스로빅|에어로빅/,'💃'],
 [/요가|필라테스|S\.?N\.?P\.?E|스트레칭|바디컨트롤/i,'🧘'],
 [/헬스|TRX|HIIT|트레이닝|바디펌프|서킷/i,'🏋️'],
 [/러닝|조깅|트램폴린|다이어트|바디슬림/,'🏃'],
 [/워킹/,'🚶'],
 [/가요|노래/,'🎤'],
];
export function sportEmoji(sport:string):string{
 return sportEmojis.find(([pattern])=>pattern.test(sport))?.[1]??'🏃';
}
