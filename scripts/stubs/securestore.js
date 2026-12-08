const m=new Map();
module.exports={WHEN_UNLOCKED_THIS_DEVICE_ONLY:1,getItemAsync:async k=>m.get(k)??null,setItemAsync:async(k,v)=>{m.set(k,v)},deleteItemAsync:async k=>{m.delete(k)}};
