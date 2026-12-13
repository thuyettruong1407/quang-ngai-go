// Run only inside the disposable demo emulator suite.
import assert from 'node:assert/strict'
import {initializeApp,deleteApp} from 'firebase/app'
import {connectAuthEmulator,getAuth,createUserWithEmailAndPassword} from 'firebase/auth'
import {getFirestore,connectFirestoreEmulator,setDoc,getDoc,doc,updateDoc,serverTimestamp} from 'firebase/firestore'
import {getStorage,connectStorageEmulator,uploadBytes,deleteObject,ref} from 'firebase/storage'
const projectId='demo-quangngai',host=process.env.FIRESTORE_EMULATOR_HOST
assert.equal(host,'127.0.0.1:8080');assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9099')
const app=initializeApp({projectId,apiKey:'demo-only',storageBucket:'demo-quangngai.appspot.com'}),auth=getAuth(app),db=getFirestore(app),storage=getStorage(app)
connectStorageEmulator(storage,'127.0.0.1',9199)
connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8080)
try {
 await assert.rejects(setDoc(doc(db,'reviews','guest'),{stars:5}),{code:'permission-denied'})
 const email=`guest-${Date.now()}@example.test`,{user}=await createUserWithEmailAndPassword(auth,email,'only-emulator-123');const uid=user.uid,target=doc(db,'users',uid)
 await setDoc(target,{uid,email,displayName:'Guest',avatar:'',role:'user',plan:'free',locked:false,premiumExpireAt:null,visitedPlaces:[],badges:[],savedItineraries:[]});assert.equal((await getDoc(target)).data().role,'user')
 for(const change of [{role:'admin'},{plan:'premium_year'},{visitedPlaces:['sample']}])await assert.rejects(updateDoc(target,change),{code:'permission-denied'})
 const base=`http://${host}/v1/projects/${projectId}/databases/(default)/documents`,headers={Authorization:'Bearer owner','Content-Type':'application/json'}
 assert.ok((await fetch(`${base}/places/sample`,{method:'PATCH',headers,body:JSON.stringify({fields:{visible:{booleanValue:true}}})})).ok)
 const review=doc(db,'reviews',`sample_${uid}`);await setDoc(review,{uid,point:'sample',stars:4,comment:'Test',photo:'',author:'Guest',checkedIn:false,updatedAt:serverTimestamp()});await updateDoc(review,{stars:5,updatedAt:serverTimestamp()});assert.equal((await getDoc(review)).data().stars,5)
 const image=ref(storage,`reviews/${uid}/test-photo`);await uploadBytes(image,new Uint8Array([1,2,3]),{contentType:'image/jpeg'});await deleteObject(image)
 await assert.rejects(uploadBytes(ref(storage,'catalog/eateries/test'),new Uint8Array([1]),{contentType:'image/jpeg'}),{code:'storage/unauthorized'})
 console.log('PASS guest lock, profile bootstrap, permissions, owner review writes, Storage owner upload/delete and catalog restrictions')
} finally {await deleteApp(app)}