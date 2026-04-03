import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { collection, query, where, getDocs, updateDoc, doc, increment } from 'firebase/firestore';
import { db } from '../firebase';
import { Link as LinkType } from '../types';
import Profile from './Profile';

export default function Resolver() {
  const { id } = useParams<{ id: string }>();
  const [status, setStatus] = useState<'checking' | 'redirecting' | 'not_link'>('checking');

  useEffect(() => {
    const checkShortLink = async () => {
      if (!id) return;
      
      try {
        const linksRef = collection(db, 'links');
        const q = query(linksRef, where('shortCode', '==', id));
        const querySnapshot = await getDocs(q);
        
        if (!querySnapshot.empty) {
          setStatus('redirecting');
          const linkDoc = querySnapshot.docs[0];
          const linkData = linkDoc.data() as LinkType;

          try {
            await updateDoc(doc(db, 'links', linkDoc.id), {
              clicks: increment(1)
            });
          } catch (e) {
            console.error(e);
          }

          window.location.href = linkData.url;
        } else {
          setStatus('not_link');
        }
      } catch (err) {
        console.error(err);
        setStatus('not_link');
      }
    };

    checkShortLink();
  }, [id]);

  if (status === 'checking' || status === 'redirecting') {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center">
        <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        {status === 'redirecting' && <p className="text-slate-400">Redirecting...</p>}
      </div>
    );
  }

  return <Profile usernameProp={id} />;
}
