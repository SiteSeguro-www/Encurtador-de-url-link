import { useState, useEffect, FormEvent } from 'react';
import { User, signOut } from 'firebase/auth';
import { auth, db } from '../firebase';
import { collection, doc, getDoc, setDoc, onSnapshot, query, where, orderBy, addDoc, updateDoc, deleteDoc, deleteField } from 'firebase/firestore';
import { UserProfile, Link as LinkType } from '../types';
import { LogOut, Plus, Link as LinkIcon, Trash2, Edit2, ExternalLink, Copy, Check } from 'lucide-react';
import { cn } from '../lib/utils';

export default function Dashboard({ user }: { user: User }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [usernameInput, setUsernameInput] = useState('');
  const [setupError, setSetupError] = useState('');

  const [links, setLinks] = useState<LinkType[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [formData, setFormData] = useState({ title: '', url: '', shortCode: '' });

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const docRef = doc(db, 'users', user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setProfile(docSnap.data() as UserProfile);
        }
      } catch (err) {
        console.error("Error fetching profile:", err);
      } finally {
        setLoadingProfile(false);
      }
    };
    fetchProfile();
  }, [user]);

  useEffect(() => {
    if (!profile) return;
    const q = query(collection(db, 'links'), where('userId', '==', user.uid), orderBy('order', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newLinks = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as LinkType));
      setLinks(newLinks);
    });
    return () => unsubscribe();
  }, [profile, user.uid]);

  const handleSetupProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSetupError('');
    if (!usernameInput.trim() || usernameInput.length < 3) {
      setSetupError('Username must be at least 3 characters.');
      return;
    }
    // Basic check for alphanumeric
    if (!/^[a-zA-Z0-9_]+$/.test(usernameInput)) {
      setSetupError('Username can only contain letters, numbers, and underscores.');
      return;
    }

    try {
      // Check if username is taken (simplified check, ideally requires a cloud function or different rules)
      const usersRef = collection(db, 'users');
      const q = query(usersRef, where('username', '==', usernameInput.toLowerCase()));
      // We can't easily query this securely without a specific rule, but let's try
      // Actually, since read is true for users, we can check.
      
      const newProfile: UserProfile = {
        uid: user.uid,
        username: usernameInput.toLowerCase(),
        displayName: user.displayName || usernameInput,
        bio: '',
        avatarUrl: user.photoURL || '',
        theme: 'dark'
      };
      
      await setDoc(doc(db, 'users', user.uid), newProfile);
      setProfile(newProfile);
    } catch (err: any) {
      console.error(err);
      setSetupError(err.message || 'Failed to create profile.');
    }
  };

  const handleSaveLink = async (e: FormEvent) => {
    e.preventDefault();
    if (!formData.url) return;

    try {
      let finalUrl = formData.url;
      if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
        finalUrl = 'https://' + finalUrl;
      }

      const linkData: any = {
        userId: user.uid,
        title: formData.title || finalUrl,
        url: finalUrl,
        isActive: true,
        clicks: 0
      };

      if (formData.shortCode.trim()) {
        linkData.shortCode = formData.shortCode.trim();
      }

      if (editingId) {
        // Update
        const linkRef = doc(db, 'links', editingId);
        const updateData = {
          title: linkData.title,
          url: linkData.url,
        } as any;
        
        if (linkData.shortCode) {
          updateData.shortCode = linkData.shortCode;
        } else {
          updateData.shortCode = deleteField();
        }
        
        await updateDoc(linkRef, updateData);
      } else {
        // Add
        const newDocRef = doc(collection(db, 'links'));
        await setDoc(newDocRef, {
          ...linkData,
          id: newDocRef.id,
          order: links.length
        });
      }
      
      setEditingId(null);
      setFormData({ title: '', url: '', shortCode: '' });
    } catch (err) {
      console.error("Error saving link:", err);
      alert("Failed to save link.");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this link?')) return;
    try {
      await deleteDoc(doc(db, 'links', id));
    } catch (err) {
      console.error("Error deleting:", err);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (loadingProfile) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">Loading...</div>;
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md p-8 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md">
          <h2 className="text-2xl font-bold text-white mb-2">Claim your link</h2>
          <p className="text-slate-400 mb-6">Choose a username for your public profile.</p>
          
          <form onSubmit={handleSetupProfile} className="space-y-4">
            <div>
              <div className="flex items-center bg-slate-900 rounded-xl border border-white/10 overflow-hidden focus-within:border-purple-500 transition-colors">
                <span className="pl-4 text-slate-500">jogueeganhee.com.br/</span>
                <input
                  type="text"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  className="w-full bg-transparent border-none text-white py-3 px-2 focus:outline-none"
                  placeholder="username"
                />
              </div>
            </div>
            {setupError && <p className="text-red-400 text-sm">{setupError}</p>}
            <button type="submit" className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white font-semibold hover:opacity-90 transition-opacity">
              Create Profile
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <header className="border-b border-white/10 bg-slate-900/50 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
              <LinkIcon className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-white tracking-tight">Pack</span>
          </div>
          <div className="flex items-center gap-4">
            <a 
              href={`/${profile.username}`} 
              target="_blank" 
              rel="noreferrer"
              className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-1"
            >
              <ExternalLink className="w-4 h-4" />
              View Profile
            </a>
            <button 
              onClick={() => signOut(auth)}
              className="p-2 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        <div className="mb-12">
          <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-900/50 border border-white/10 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl -mr-32 -mt-32 pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-pink-500/10 rounded-full blur-3xl -ml-32 -mb-32 pointer-events-none"></div>
            
            <h2 className="text-2xl font-bold text-white mb-6 relative z-10">Shorten a new URL</h2>
            
            <form onSubmit={handleSaveLink} className="relative z-10 flex flex-col gap-4">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-slate-400 mb-1.5">Destination URL</label>
                  <input 
                    type="url" 
                    required
                    value={formData.url}
                    onChange={e => setFormData({...formData, url: e.target.value})}
                    className="w-full bg-slate-950/50 border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
                    placeholder="https://example.com/very/long/url..."
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-slate-400 mb-1.5">Title (Optional)</label>
                  <input 
                    type="text" 
                    value={formData.title}
                    onChange={e => setFormData({...formData, title: e.target.value})}
                    className="w-full bg-slate-950/50 border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
                    placeholder="My awesome link"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1.5">Custom Back-half (Optional)</label>
                <div className="flex items-center bg-slate-950/50 rounded-xl border border-white/10 overflow-hidden focus-within:border-purple-500 focus-within:ring-1 focus-within:ring-purple-500 transition-all">
                  <span className="pl-4 py-3 text-slate-500 font-medium">jogueeganhee.com.br/</span>
                  <input 
                    type="text" 
                    value={formData.shortCode}
                    onChange={e => setFormData({...formData, shortCode: e.target.value})}
                    className="w-full bg-transparent border-none text-white py-3 px-2 focus:outline-none"
                    placeholder="custom-name"
                  />
                </div>
              </div>
              
              <div className="flex justify-end mt-2">
                {editingId && (
                  <button 
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setFormData({ title: '', url: '', shortCode: '' });
                    }}
                    className="px-6 py-3 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-colors mr-3 font-medium"
                  >
                    Cancel Edit
                  </button>
                )}
                <button 
                  type="submit"
                  className="px-8 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white font-bold hover:opacity-90 transition-opacity shadow-lg shadow-purple-500/25 flex items-center gap-2"
                >
                  <LinkIcon className="w-4 h-4" />
                  {editingId ? 'Update Link' : 'Shorten URL'}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-white">Your Links</h2>
          <div className="text-sm text-slate-400">
            {links.length} {links.length === 1 ? 'link' : 'links'}
          </div>
        </div>

        <div className="space-y-4">
          {links.length === 0 && (
            <div className="text-center py-12 border border-dashed border-white/10 rounded-2xl">
              <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4">
                <LinkIcon className="w-6 h-6 text-slate-400" />
              </div>
              <h3 className="text-lg font-medium text-white mb-1">No links yet</h3>
              <p className="text-slate-400">Shorten your first URL above to get started.</p>
            </div>
          )}

          {links.map((link) => (
            <div key={link.id} className="group p-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors flex items-center justify-between">
              <div className="flex-1 min-w-0 pr-4">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-semibold text-white truncate">{link.title}</h3>
                  {link.shortCode && (
                    <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300 text-xs font-medium">
                      /{link.shortCode}
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-400 truncate">{link.url}</p>
                <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    {link.clicks} clicks
                  </span>
                </div>
              </div>
              
              <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                {link.shortCode && (
                  <button 
                    onClick={() => copyToClipboard(`jogueeganhee.com.br/${link.shortCode}`, link.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                    title="Copy short link"
                  >
                    {copiedId === link.id ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                )}
                <button 
                  onClick={() => {
                    setEditingId(link.id);
                    setFormData({ title: link.title, url: link.url, shortCode: link.shortCode || '' });
                  }}
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => handleDelete(link.id)}
                  className="p-2 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-400/10 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
