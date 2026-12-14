function estimate(word){
 const base=word.replace(/'/g,'').replace(/([^sxzch])es$/,'$1e').replace(/([^td])ed$/,'$1').replace(/([^aeiouy])le$/,'$1la').replace(/e$/,'')
 return Math.max(1,(base.match(/[aeiouy]+/g)||[]).length)
}
function count(line){
 const words=line.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/’/g,"'").match(/[a-z]+(?:'[a-z]+)*/g)||[]
 return words.reduce((sum,w)=>sum+(exceptions.get(w)??estimate(w)),0)
}
