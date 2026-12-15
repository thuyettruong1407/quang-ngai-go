// Only the disposable emulator project; never production.
import assert from 'node:assert/strict'
import { initializeApp, deleteApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, createUserWithEmailAndPassword } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDocFromServer, getDocsFromServer, collection, query, where, updateDoc, deleteDoc, writeBatch, serverTimestamp } from 'firebase/firestore'
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8080')
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9099')
const apps=[]
async function client(name,role) {
 const app=initializeApp({projectId:'demo-quangngai',apiKey:'demo-only'},name);apps.push(app)
 const auth=getAuth(app),db=getFirestore(app);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8080)
 if (!role) return {db}
 const email=`${name}-${Date.now()}@example.test`,{user}=await createUserWithEmailAndPassword(auth,email,'emulator-only-123'),uid=user.uid
 await setDoc(doc(db,'users',uid),{uid,email,displayName:name,avatar:'',role:'user',plan:'free',locked:false,premiumExpireAt:null,visitedPlaces:[],badges:[],savedItineraries:[]})
 if(role==='admin') {
  const r=await fetch(`http://127.0.0.1:8080/v1/projects/demo-quangngai/databases/(default)/documents/users/${uid}?updateMask.fieldPaths=role`,{method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields:{role:{stringValue:'admin'}}})});assert.ok(r.ok)
 }
 return {db,uid,email}
}
try {
 const [writer,admin,guest,other]=await Promise.all([client('blog-writer','user'),client('blog-admin','admin'),client('blog-guest'),client('blog-other','user')])
 const id=`rules-${Date.now()}`, ref=c=>doc(c.db,'travel_blogs',id),note=c=>doc(ref(c),'private','review')
 const b={id:'text',type:'text',textVi:'Quảng Ngãi',textEn:'A travel story',captionVi:'',captionEn:'',url:'',width:'wide',font:'serif',size:'large',align:'justify',color:'leaf',bold:true,italic:true,underline:true}
 const data={id,authorName:'Author',authorUid:writer.uid,authorEmail:null,adminNote:'',titleVi:'Du lịch',titleEn:'Travel',summaryVi:'Hành trình',summaryEn:'A journey',region:'bien-dao',contentBlocks:[b],status:'pending',createdAt:serverTimestamp(),updatedAt:serverTimestamp(),approvedAt:null}
 const denied=fn=>assert.rejects(fn,{code:'permission-denied'})
 async function malformed(content) {
  const batch=writeBatch(writer.db);batch.set(ref(writer),{...data,contentBlocks:[content]});batch.set(doc(ref(writer),'blocks','0'),{content});await denied(batch.commit())
 }
 await malformed({...b,font:'evil'})
 await malformed({...b,type:'image',url:'javascript:alert(1)'})
 await malformed({...b,textEn:42})
 await denied(setDoc(ref(guest),data))
 await denied(setDoc(ref(writer),{...data,status:'approved',approvedAt:serverTimestamp()}))
 await denied(setDoc(ref(writer),{...data,authorUid:other.uid}))
 await denied(setDoc(ref(writer),{...data,contentBlocks:[{...b,font:'evil'}]}))
 await denied(setDoc(ref(writer),{...data,contentBlocks:[{...b,type:'image',url:'javascript:alert(1)'}]}))
 await denied(setDoc(ref(writer),{...data,authorEmail:writer.email}))
 const batch=writeBatch(writer.db);batch.set(ref(writer),data);batch.set(note(writer),{authorEmail:writer.email,adminNote:''});batch.set(doc(ref(writer),'blocks','0'),{content:b});await batch.commit()
 assert.equal((await getDocFromServer(ref(writer))).data().status,'pending')
 await denied(getDocFromServer(ref(guest)));await denied(getDocFromServer(ref(other)))
 await denied(getDocsFromServer(collection(guest.db,'travel_blogs')))
 assert.equal((await getDocsFromServer(query(collection(guest.db,'travel_blogs'),where('status','==','approved')))).docs.filter(d=>d.id===id).length,0)
 await denied(updateDoc(ref(writer),{status:'approved',approvedAt:serverTimestamp(),updatedAt:serverTimestamp()}))
 await denied(updateDoc(ref(writer),{titleVi:'Rewrite after submission'}))
 await denied(updateDoc(ref(admin),{status:'rejected',updatedAt:serverTimestamp(),approvedAt:null}))
 const reject=writeBatch(admin.db);reject.update(ref(admin),{status:'rejected',updatedAt:serverTimestamp(),approvedAt:null});reject.update(note(admin),{adminNote:'Please add sources.'});await reject.commit()
 assert.equal((await getDocFromServer(note(writer))).data().adminNote,'Please add sources.')
 await updateDoc(ref(admin),{status:'approved',updatedAt:serverTimestamp(),approvedAt:serverTimestamp()})
 assert.equal((await getDocFromServer(ref(guest))).data().authorEmail,null)
 await denied(getDocFromServer(note(guest)));await denied(getDocFromServer(note(other)))
 await updateDoc(ref(admin),{status:'pending',updatedAt:serverTimestamp(),approvedAt:null})
 await denied(getDocFromServer(ref(guest)))
 // Exercise the full 8-block atomic validation path.
 const longId=id+'-long',longRef=doc(writer.db,'travel_blogs',longId), blocks=Array.from({length:8},(_,i)=>({...b,id:String(i)})),long=writeBatch(writer.db)
 long.set(longRef,{...data,id:longId,contentBlocks:blocks});long.set(doc(longRef,'private','review'),{authorEmail:writer.email,adminNote:''});blocks.forEach((content,i)=>long.set(doc(longRef,'blocks',String(i)),{content}));await long.commit()
 await deleteDoc(doc(admin.db,'travel_blogs',longId))
 const remove=writeBatch(admin.db);remove.delete(note(admin));remove.delete(ref(admin));await remove.commit()
 console.log('PASS: guest/owner isolation, query filtering, no self-approval, field/block validation, private email/notes, rejection, approval, unpublish, 8 blocks, delete')
} finally { await Promise.all(apps.map(deleteApp)) }