import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { UserProfile, Link as LinkType } from '../types';
import { ExternalLink } from 'lucide-react';
import { motion } from 'motion/react';

export default function Profile({ usernameProp }: { usernameProp?: string }) {
  const { username: paramUsername, id } = useParams<{ username: string, id: string }>();
  const username = usernameProp || paramUsername || id;
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [links, setLinks] = useState<LinkType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchProfileAndLinks = async () => {
      if (!username) return;
      try {
        // Find user by username
        const usersRef = collection(db, 'users');
        const q = query(usersRef, where('username', '==', username.toLowerCase()));
        const querySnapshot = await getDocs(q);
        
        if (querySnapshot.empty) {
          setError('Profile not found');
          setLoading(false);
          return;
        }

        const userDoc = querySnapshot.docs[0];
        const userData = userDoc.data() as UserProfile;
        setProfile(userData);

        // Fetch links
        const linksRef = collection(db, 'links');
        const linksQuery = query(linksRef, where('userId', '==', userData.uid), orderBy('order', 'asc'));
        const linksSnapshot = await getDocs(linksQuery);
        
        const fetchedLinks = linksSnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as LinkType));
        setLinks(fetchedLinks.filter(link => link.isActive));
        
      } catch (err) {
        console.error(err);
        setError('Failed to load profile');
      } finally {
        setLoading(false);
      }
    };

    fetchProfileAndLinks();
  }, [username]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white">
        <h1 className="text-4xl font-bold mb-4">404</h1>
        <p className="text-slate-400">{error || 'Profile not found'}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 py-16 px-4 flex flex-col items-center relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-purple-500/20 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-pink-500/20 blur-[120px] pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md flex flex-col items-center z-10"
      >
        {profile.avatarUrl ? (
          <img 
            src={profile.avatarUrl} 
            alt={profile.displayName} 
            className="w-24 h-24 rounded-full border-4 border-white/10 shadow-xl mb-4 object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-3xl font-bold text-white mb-4 shadow-xl">
            {profile.displayName.charAt(0).toUpperCase()}
          </div>
        )}
        
        <h1 className="text-2xl font-bold text-white mb-1">{profile.displayName}</h1>
        <p className="text-slate-400 mb-8 text-center">@{profile.username}</p>

        <div className="w-full space-y-4">
          {links.map((link, index) => (
            <motion.a
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              key={link.id}
              href={link.shortCode ? `/${link.shortCode}` : link.url}
              target={link.shortCode ? "_self" : "_blank"}
              rel={link.shortCode ? "" : "noopener noreferrer"}
              className="group relative flex items-center justify-center w-full p-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 hover:scale-[1.02] transition-all duration-300 overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              <span className="font-medium text-white relative z-10">{link.title}</span>
              <ExternalLink className="w-4 h-4 text-slate-400 absolute right-4 opacity-0 group-hover:opacity-100 transition-opacity" />
            </motion.a>
          ))}
        </div>
      </motion.div>
      
      <div className="mt-16 text-sm text-slate-500 z-10">
        <a href="/" className="hover:text-white transition-colors">Powered by Pack</a>
      </div>
    </div>
  );
}
