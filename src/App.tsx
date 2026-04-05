import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Cpu, 
  Shield, 
  Zap, 
  MessageSquare, 
  Send, 
  User, 
  LogOut, 
  LogIn, 
  Image as ImageIcon, 
  Search, 
  MapPin, 
  ChevronRight,
  Menu,
  X,
  Loader2,
  Sparkles,
  ArrowRight,
  Github,
  Twitter,
  Linkedin
} from 'lucide-react';
import { GoogleGenAI, Type, ThinkingLevel, Modality } from "@google/genai";
import Markdown from 'react-markdown';
import { 
  auth, 
  db, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  limit 
} from './firebase';
import { cn } from './lib/utils';

// --- Types ---
interface Message {
  role: 'user' | 'model';
  text: string;
}

interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  role: 'user' | 'admin';
}

// --- AI Initialization ---
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

// --- Components ---

const Navbar = ({ user, onLogin, onLogout }: { user: UserProfile | null, onLogin: () => void, onLogout: () => void }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <nav className={cn(
      "fixed top-0 left-0 right-0 z-50 transition-all duration-300 border-b",
      isScrolled ? "bg-black/80 backdrop-blur-md border-white/10 py-3" : "bg-transparent border-transparent py-5"
    )}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
            <Cpu className="text-white w-6 h-6" />
          </div>
          <span className="text-2xl font-bold tracking-tighter text-white">CYBERNETT</span>
        </div>

        <div className="hidden md:flex items-center gap-8">
          <a href="#services" className="text-sm font-medium text-gray-300 hover:text-white transition-colors">Services</a>
          <a href="#ai-tools" className="text-sm font-medium text-gray-300 hover:text-white transition-colors">AI Tools</a>
          <a href="#contact" className="text-sm font-medium text-gray-300 hover:text-white transition-colors">Contact</a>
          {user ? (
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-white/5 rounded-full border border-white/10">
                {user.photoURL ? (
                  <img src={user.photoURL} alt={user.displayName || ''} className="w-6 h-6 rounded-full" referrerPolicy="no-referrer" />
                ) : (
                  <User className="w-4 h-4 text-gray-400" />
                )}
                <span className="text-xs text-gray-300 font-medium">{user.displayName}</span>
              </div>
              <button onClick={onLogout} className="text-gray-400 hover:text-white transition-colors">
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <button 
              onClick={onLogin}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-full transition-all flex items-center gap-2"
            >
              <LogIn className="w-4 h-4" />
              Sign In
            </button>
          )}
        </div>

        <button className="md:hidden text-white" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
          {isMobileMenuOpen ? <X /> : <Menu />}
        </button>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="md:hidden bg-black border-b border-white/10 px-4 py-6 flex flex-col gap-4"
          >
            <a href="#services" className="text-lg font-medium text-gray-300" onClick={() => setIsMobileMenuOpen(false)}>Services</a>
            <a href="#ai-tools" className="text-lg font-medium text-gray-300" onClick={() => setIsMobileMenuOpen(false)}>AI Tools</a>
            <a href="#contact" className="text-lg font-medium text-gray-300" onClick={() => setIsMobileMenuOpen(false)}>Contact</a>
            {user ? (
              <button onClick={onLogout} className="flex items-center gap-2 text-red-400 font-medium">
                <LogOut className="w-5 h-5" /> Sign Out
              </button>
            ) : (
              <button onClick={onLogin} className="w-full py-3 bg-blue-600 text-white font-bold rounded-xl">Sign In</button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

const Chatbot = () => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: 'Hello! I am the CYBERNETT AI assistant. How can I help you today with our technology solutions?' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsLoading(true);

    try {
      const chat = ai.chats.create({
        model: "gemini-3.1-flash-lite-preview",
        config: {
          systemInstruction: "You are the CYBERNETT AI Assistant. CYBERNETT is a leading technology firm specializing in AI, Cybersecurity, and Cloud Infrastructure. Be professional, helpful, and concise. If asked about services, mention AI integration, threat detection, and scalable cloud systems.",
        },
      });

      // Maintain history
      const history = messages.map(m => ({
        role: m.role,
        parts: [{ text: m.text }]
      }));

      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite-preview",
        contents: [
          ...history,
          { role: 'user', parts: [{ text: userMsg }] }
        ],
        config: {
          tools: [{ googleSearch: {} }],
        }
      });

      setMessages(prev => [...prev, { role: 'model', text: response.text || "I'm sorry, I couldn't process that." }]);
    } catch (error) {
      console.error("Chat error:", error);
      setMessages(prev => [...prev, { role: 'model', text: "An error occurred. Please try again later." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden flex flex-col h-[500px] shadow-2xl">
      <div className="p-4 border-b border-white/10 bg-white/5 flex items-center gap-3">
        <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-white">CYBERNETT Assistant</h3>
          <p className="text-[10px] text-blue-400 font-medium">Online • Powered by Gemini</p>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide">
        {messages.map((msg, i) => (
          <div key={i} className={cn(
            "flex",
            msg.role === 'user' ? "justify-end" : "justify-start"
          )}>
            <div className={cn(
              "max-w-[80%] p-3 rounded-2xl text-sm",
              msg.role === 'user' 
                ? "bg-blue-600 text-white rounded-tr-none" 
                : "bg-white/10 text-gray-200 rounded-tl-none border border-white/5"
            )}>
              <div className="prose prose-invert prose-sm max-w-none">
                <Markdown>
                  {msg.text}
                </Markdown>
              </div>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white/10 p-3 rounded-2xl rounded-tl-none border border-white/5 flex gap-1">
              <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1 }} className="w-1.5 h-1.5 bg-gray-400 rounded-full" />
              <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1.5 h-1.5 bg-gray-400 rounded-full" />
              <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1.5 h-1.5 bg-gray-400 rounded-full" />
            </div>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-white/10 bg-black/20">
        <div className="relative">
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask anything..."
            className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-4 pr-12 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
          />
          <button 
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-blue-500 hover:text-blue-400 disabled:text-gray-600 transition-colors"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

const ImageGenerator = () => {
  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;
    
    setIsGenerating(true);
    setError(null);
    
    try {
      // Check for API key selection if needed (though we use process.env.GEMINI_API_KEY)
      // For gemini-3-pro-image-preview, usually requires user key
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-image-preview', // Using flash-image for demo stability, can be pro-image
        contents: {
          parts: [{ text: prompt }]
        },
        config: {
          imageConfig: {
            aspectRatio: "16:9",
            imageSize: size
          }
        }
      });

      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          setGeneratedImage(`data:image/png;base64,${part.inlineData.data}`);
          break;
        }
      }
    } catch (err: any) {
      console.error("Generation error:", err);
      setError(err.message || "Failed to generate image. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-6">
      <div className="space-y-2">
        <h3 className="text-xl font-bold text-white flex items-center gap-2">
          <ImageIcon className="w-5 h-5 text-blue-500" />
          Visual Concept Generator
        </h3>
        <p className="text-sm text-gray-400">Describe your tech vision and our AI will visualize it instantly.</p>
      </div>

      <div className="space-y-4">
        <textarea 
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g. A futuristic data center with neon blue cooling systems, cinematic lighting, 8k resolution..."
          className="w-full h-32 bg-white/5 border border-white/10 rounded-xl p-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 resize-none transition-all"
        />
        
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">Resolution:</span>
            {(['1K', '2K', '4K'] as const).map(s => (
              <button 
                key={s}
                onClick={() => setSize(s)}
                className={cn(
                  "px-3 py-1 text-xs font-bold rounded-md border transition-all",
                  size === s ? "bg-blue-600 border-blue-500 text-white" : "bg-white/5 border-white/10 text-gray-400 hover:border-white/30"
                )}
              >
                {s}
              </button>
            ))}
          </div>
          
          <button 
            onClick={handleGenerate}
            disabled={isGenerating || !prompt.trim()}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 text-white text-sm font-bold rounded-xl transition-all flex items-center gap-2"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {isGenerating ? "Generating..." : "Generate Vision"}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-xs text-red-400">
          {error}
        </div>
      )}

      <div className="aspect-video w-full bg-black/40 rounded-xl border border-white/5 overflow-hidden flex items-center justify-center relative group">
        {generatedImage ? (
          <img src={generatedImage} alt="Generated tech vision" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <div className="text-center space-y-2">
            <ImageIcon className="w-12 h-12 text-white/10 mx-auto" />
            <p className="text-xs text-white/20 font-medium">Your vision will appear here</p>
          </div>
        )}
        {isGenerating && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-4">
            <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
            <p className="text-sm font-medium text-white animate-pulse">Processing Neural Networks...</p>
          </div>
        )}
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
        if (userDoc.exists()) {
          setUser(userDoc.data() as UserProfile);
        } else {
          const newUser: UserProfile = {
            uid: firebaseUser.uid,
            displayName: firebaseUser.displayName,
            email: firebaseUser.email,
            photoURL: firebaseUser.photoURL,
            role: 'user'
          };
          await setDoc(doc(db, 'users', firebaseUser.uid), {
            ...newUser,
            createdAt: new Date().toISOString()
          });
          setUser(newUser);
        }
      } else {
        setUser(null);
      }
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name || !contactForm.email || !contactForm.message) return;
    
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'inquiries'), {
        ...contactForm,
        userId: user?.uid || null,
        status: 'new',
        createdAt: new Date().toISOString()
      });
      setSubmitSuccess(true);
      setContactForm({ name: '', email: '', subject: '', message: '' });
      setTimeout(() => setSubmitSuccess(false), 5000);
    } catch (error) {
      console.error("Contact submit error:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white selection:bg-blue-500/30">
      <Navbar user={user} onLogin={handleLogin} onLogout={handleLogout} />

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[800px] bg-blue-600/10 blur-[120px] rounded-full -z-10" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div 
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8 }}
              className="space-y-8"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-bold uppercase tracking-widest">
                <Sparkles className="w-3 h-3" />
                Next-Gen AI Solutions
              </div>
              <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.1]">
                Engineering the <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">Future</span> of Intelligence.
              </h1>
              <p className="text-lg text-gray-400 max-w-xl leading-relaxed">
                CYBERNETT provides cutting-edge AI infrastructure, cybersecurity, and cloud solutions for the world's most ambitious enterprises.
              </p>
              <div className="flex flex-wrap gap-4">
                <button className="px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl transition-all shadow-lg shadow-blue-600/20 flex items-center gap-2 group">
                  Get Started
                  <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </button>
                <button className="px-8 py-4 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold rounded-2xl transition-all">
                  View Solutions
                </button>
              </div>
              <div className="flex items-center gap-8 pt-4">
                <div className="space-y-1">
                  <p className="text-2xl font-bold">500+</p>
                  <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Enterprise Clients</p>
                </div>
                <div className="w-px h-10 bg-white/10" />
                <div className="space-y-1">
                  <p className="text-2xl font-bold">99.9%</p>
                  <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Uptime SLA</p>
                </div>
                <div className="w-px h-10 bg-white/10" />
                <div className="space-y-1">
                  <p className="text-2xl font-bold">24/7</p>
                  <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Expert Support</p>
                </div>
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="relative"
            >
              <div className="absolute -inset-4 bg-blue-500/20 blur-3xl rounded-full -z-10 animate-pulse" />
              <div className="bg-white/5 border border-white/10 rounded-3xl p-2 backdrop-blur-sm">
                <img 
                  src="https://picsum.photos/seed/cybernett-tech/1200/800" 
                  alt="Tech Visualization" 
                  className="rounded-2xl w-full object-cover aspect-[4/3]"
                  referrerPolicy="no-referrer"
                />
              </div>
              {/* Floating Badge */}
              <motion.div 
                animate={{ y: [0, -10, 0] }}
                transition={{ repeat: Infinity, duration: 4 }}
                className="absolute -bottom-6 -left-6 bg-black/80 backdrop-blur-md border border-white/10 p-4 rounded-2xl flex items-center gap-4 shadow-2xl"
              >
                <div className="w-12 h-12 bg-green-500/20 rounded-xl flex items-center justify-center">
                  <Shield className="text-green-500 w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">Quantum Secure</p>
                  <p className="text-[10px] text-gray-400 font-medium">Active Protection Enabled</p>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className="py-24 bg-white/[0.02]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-4 mb-16">
            <h2 className="text-3xl md:text-5xl font-bold tracking-tight">Our Core Expertise</h2>
            <p className="text-gray-400 max-w-2xl mx-auto">We provide the building blocks for the next generation of digital transformation.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              { icon: Cpu, title: "AI Infrastructure", desc: "Custom-built compute clusters optimized for large language models and neural networks." },
              { icon: Shield, title: "Cybersecurity", desc: "Zero-trust architecture and real-time threat detection powered by autonomous AI agents." },
              { icon: Zap, title: "Cloud Acceleration", desc: "Edge computing solutions that reduce latency and scale your global operations instantly." }
            ].map((service, i) => (
              <motion.div 
                key={i}
                whileHover={{ y: -10 }}
                className="p-8 bg-white/5 border border-white/10 rounded-3xl space-y-6 hover:bg-white/[0.07] transition-all group"
              >
                <div className="w-14 h-14 bg-blue-600/10 rounded-2xl flex items-center justify-center group-hover:bg-blue-600 transition-colors">
                  <service.icon className="w-7 h-7 text-blue-500 group-hover:text-white transition-colors" />
                </div>
                <h3 className="text-xl font-bold">{service.title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">{service.desc}</p>
                <button className="text-blue-400 text-sm font-bold flex items-center gap-2 hover:text-blue-300 transition-colors">
                  Learn More <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Tools Section */}
      <section id="ai-tools" className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-16 items-start">
            <div className="space-y-12">
              <div className="space-y-4">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight">Experience our <span className="text-blue-500">Intelligence</span>.</h2>
                <p className="text-gray-400 text-lg">Interact with our live AI models to see how we can transform your data into actionable visual and textual insights.</p>
              </div>
              
              <div className="space-y-8">
                <div className="flex gap-4">
                  <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center shrink-0">
                    <Search className="w-6 h-6 text-blue-400" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white">Search Grounding</h4>
                    <p className="text-sm text-gray-500">Our models access real-time web data to provide accurate, up-to-date information.</p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center shrink-0">
                    <MapPin className="w-6 h-6 text-green-400" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white">Spatial Intelligence</h4>
                    <p className="text-sm text-gray-500">Integrated Google Maps data for location-aware business logic and logistics.</p>
                  </div>
                </div>
              </div>

              <Chatbot />
            </div>

            <div className="space-y-8 lg:sticky lg:top-32">
              <ImageGenerator />
              
              <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl p-8 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 blur-3xl rounded-full -translate-y-1/2 translate-x-1/2 group-hover:scale-150 transition-transform duration-700" />
                <h3 className="text-2xl font-bold mb-4">Ready to upgrade?</h3>
                <p className="text-blue-100 mb-8 leading-relaxed">Join 500+ companies already using CYBERNETT to power their next-gen applications.</p>
                <button className="w-full py-4 bg-white text-blue-700 font-bold rounded-2xl hover:bg-blue-50 transition-all">
                  Schedule a Demo
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-24 bg-white/[0.02]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white/5 border border-white/10 rounded-[40px] overflow-hidden grid lg:grid-cols-2">
            <div className="p-12 lg:p-20 space-y-8 bg-blue-600">
              <h2 className="text-4xl md:text-5xl font-bold text-white tracking-tight">Let's build something <span className="text-blue-200 italic">extraordinary</span>.</h2>
              <p className="text-blue-100 text-lg">Our experts are ready to help you navigate the complex landscape of modern technology.</p>
              
              <div className="space-y-6 pt-8">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                    <MapPin className="text-white w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">Global Headquarters</p>
                    <p className="text-sm text-blue-100">Silicon Valley, CA • London, UK • Tokyo, JP</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                    <MessageSquare className="text-white w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">Direct Support</p>
                    <p className="text-sm text-blue-100">support@cybernett.ai</p>
                  </div>
                </div>
              </div>

              <div className="flex gap-4 pt-8">
                {[Twitter, Github, Linkedin].map((Icon, i) => (
                  <button key={i} className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center hover:bg-white/20 transition-all">
                    <Icon className="w-5 h-5 text-white" />
                  </button>
                ))}
              </div>
            </div>

            <div className="p-12 lg:p-20 bg-black/40 backdrop-blur-xl">
              <form onSubmit={handleContactSubmit} className="space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Full Name</label>
                    <input 
                      required
                      type="text" 
                      value={contactForm.name}
                      onChange={(e) => setContactForm({...contactForm, name: e.target.value})}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Email Address</label>
                    <input 
                      required
                      type="email" 
                      value={contactForm.email}
                      onChange={(e) => setContactForm({...contactForm, email: e.target.value})}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all" 
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Subject</label>
                  <input 
                    type="text" 
                    value={contactForm.subject}
                    onChange={(e) => setContactForm({...contactForm, subject: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all" 
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Message</label>
                  <textarea 
                    required
                    rows={4}
                    value={contactForm.message}
                    onChange={(e) => setContactForm({...contactForm, message: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all resize-none" 
                  />
                </div>
                
                <button 
                  disabled={isSubmitting}
                  className="w-full py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 text-white font-bold rounded-2xl transition-all shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2"
                >
                  {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                  {isSubmitting ? "Sending..." : "Send Message"}
                </button>

                {submitSuccess && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 bg-green-500/10 border border-green-500/20 rounded-xl text-sm text-green-400 text-center font-medium"
                  >
                    Thank you! Your message has been received. Our team will contact you shortly.
                  </motion.div>
                )}
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex items-center gap-2">
            <Cpu className="text-blue-500 w-6 h-6" />
            <span className="text-xl font-bold tracking-tighter text-white">CYBERNETT</span>
          </div>
          <p className="text-sm text-gray-500">© 2026 CYBERNETT AI. All rights reserved. Built with precision and intelligence.</p>
          <div className="flex gap-8">
            <a href="#" className="text-xs font-medium text-gray-500 hover:text-white transition-colors">Privacy Policy</a>
            <a href="#" className="text-xs font-medium text-gray-500 hover:text-white transition-colors">Terms of Service</a>
            <a href="#" className="text-xs font-medium text-gray-500 hover:text-white transition-colors">Cookie Policy</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

