'use client';

import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { useTheme } from 'next-themes';
import { 
  Send, 
  FileUp, 
  Settings, 
  MessageSquare, 
  User, 
  Bot, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  Loader2,
  Moon,
  Sun,
  Monitor,
  PlusCircle,
  Hash,
  Menu,
  Trash2
} from 'lucide-react';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const WS_BASE_URL = process.env.NEXT_PUBLIC_WS_URL || API_BASE_URL.replace(/^http/, 'ws');

interface Message {
  text: string;
  sender: 'user' | 'bot';
  timestamp: Date;
  references?: { fileName: string; page: string }[];
}

type JobStatusValue = 'idle' | 'pending' | 'processing' | 'completed' | 'failed';

interface JobStatus {
  status: JobStatusValue;
  progress?: number;
  message?: string;
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus>({ status: 'idle' });
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [jobId, setJobId] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [indexedDocuments, setIndexedDocuments] = useState<string[]>([]);
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    const savedKey = localStorage.getItem('rag_api_key');
    if (savedKey) {
      setApiKey(savedKey);
      fetchDocuments(savedKey);
    }

    // 채팅 내역 불러오기
    const savedMessages = localStorage.getItem('rag_chat_history');
    if (savedMessages) {
      try {
        const parsed = JSON.parse(savedMessages);
        const restored = parsed.map((m: any) => ({
          ...m,
          timestamp: new Date(m.timestamp)
        }));
        setMessages(restored);
      } catch (e) {
        console.error('Failed to parse chat history', e);
      }
    } else {
      setMessages([{ 
        text: '무엇을 도와드릴까요? 문서를 업로드하면 더 정확한 답변을 드릴 수 있습니다.', 
        sender: 'bot', 
        timestamp: new Date() 
      }]);
    }
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem('rag_chat_history', JSON.stringify(messages));
    }
  }, [messages]);

  useEffect(() => {
    localStorage.setItem('rag_api_key', apiKey);
    if (apiKey) fetchDocuments(apiKey);
  }, [apiKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchDocuments = async (key: string) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/documents`, {
        headers: { 'X-API-Key': key }
      });
      const docs = response.data.documents || [];
      setIndexedDocuments(Array.isArray(docs) ? docs : []);
    } catch (error) {
      console.error('Failed to fetch documents:', error);
    }
  };

  const handleDeleteDocument = async (docName: string) => {
    if (!confirm(`'${docName}' 문서를 삭제하시겠습니까?`)) return;
    
    try {
      await axios.delete(`${API_BASE_URL}/documents/${docName}`, {
        headers: { 'X-API-Key': apiKey }
      });
      fetchDocuments(apiKey);
    } catch (error) {
      console.error('Failed to delete document:', error);
      alert('문서 삭제에 실패했습니다.');
    }
  };

  const handleClearHistory = () => {
    if (!confirm('모든 대화 내역을 삭제하시겠습니까?')) return;
    localStorage.removeItem('rag_chat_history');
    setMessages([{ 
      text: '무엇을 도와드릴까요? 문서를 업로드하면 더 정확한 답변을 드릴 수 있습니다.', 
      sender: 'bot', 
      timestamp: new Date() 
    }]);
  };

  const handleSendMessage = async () => {
    if (inputValue.trim() === '' || !apiKey || isSending) return;

    setIsSending(true);
    const userText = inputValue;
    setMessages(prev => [...prev, { text: userText, sender: 'user', timestamp: new Date() }]);
    setInputValue('');
    setMessages(prev => [...prev, { text: '', sender: 'bot', timestamp: new Date() }]);

    const wsUrl = `${WS_BASE_URL}/ws/qa?token=${apiKey}`;
    const socket = new WebSocket(wsUrl);
    let accumulatedAnswer = '';

    socket.onopen = () => socket.send(JSON.stringify({ query: userText }));
    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'token') {
          accumulatedAnswer += data.payload;
          setMessages(prev => {
            const newMsgs = [...prev];
            newMsgs[newMsgs.length - 1].text = accumulatedAnswer;
            return newMsgs;
          });
        } else if (data.type === 'metadata') {
          const { image_paths, final_answer } = data.payload;
          const refs = image_paths?.map((path: string) => {
            const parts = path.split('/');
            const fileName = parts[2] || '알 수 없는 문서';
            const pageMatch = path.match(/page_(\d+)/);
            const pageNum = pageMatch ? parseInt(pageMatch[1], 10).toString() : '1';
            return { fileName, page: pageNum };
          }) || [];

          setMessages(prev => {
            const newMsgs = [...prev];
            const lastMsg = newMsgs[newMsgs.length - 1];
            newMsgs[newMsgs.length - 1] = {
              ...lastMsg,
              text: final_answer || lastMsg.text,
              references: refs
            };
            return newMsgs;
          });
        } else if (data.type === 'end' || data.type === 'error') socket.close();
      } catch (e) { console.error(e); }
    };
    socket.onclose = () => setIsSending(false);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    if (!apiKey) {
      alert('사이드바 하단에 Access Token을 먼저 입력해주세요.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setSelectedFile(file);
    setJobStatus({ status: 'pending', message: '파일 업로드 중...' });
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await axios.post(`${API_BASE_URL}/ingest`, formData, {
        headers: { 'X-API-Key': apiKey, 'Content-Type': 'multipart/form-data' }
      });
      setJobId(res.data.job_id);
      startPolling(res.data.job_id);
    } catch (e: any) { 
      const errorMsg = e.response?.data?.detail || '업로드에 실패했습니다. 서버 상태를 확인하세요.';
      setJobStatus({ status: 'failed', message: errorMsg }); 
      alert(errorMsg);
    }
  };

  const startPolling = (id: string) => {
    const interval = setInterval(async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/ingest/status/${id}`, { headers: { 'X-API-Key': apiKey } });
        const { status, details, message } = res.data;
        
        const newStatus: JobStatus = {
          status,
          progress: details?.progress,
          message
        };
        setJobStatus(newStatus);

        if (status === 'completed' || status === 'failed') {
          clearInterval(interval);
          if (status === 'completed') {
            fetchDocuments(apiKey);
          }
          setTimeout(() => setJobStatus({ status: 'idle' }), 3000);
        }
      } catch { 
        clearInterval(interval); 
        setJobStatus({ status: 'failed', message: 'Polling failed' }); 
      }
    }, 2000);
  };

  if (!mounted) return null;

  return (
    <div className="flex h-screen bg-background text-foreground font-sans transition-all duration-500 overflow-hidden">
      <aside className={`relative h-full ${isSidebarOpen ? 'w-80' : 'w-20'} bg-sidebar/80 glass-effect border-r border-border-custom transition-all duration-500 ease-in-out flex flex-col shrink-0 overflow-hidden z-20`}>
        <div className="p-5 flex flex-col h-full">
          <div className="flex items-center h-12">
            <div className="w-10 flex justify-center shrink-0">
              <button 
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                className="bg-accent-primary p-2.5 rounded-2xl text-white hover:scale-110 btn-glow transition-all shadow-lg active:scale-95"
                title={isSidebarOpen ? "사이드바 닫기" : "사이드바 열기"}
              >
                <Menu size={20} />
              </button>
            </div>
            <h2 className={`ml-4 text-lg font-bold tracking-tight text-foreground transition-all duration-500 ${isSidebarOpen ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-10 pointer-events-none'}`}>
              설정
            </h2>
          </div>

          <div className={`flex-1 flex flex-col mt-10 transition-all duration-500 ${isSidebarOpen ? 'opacity-100 visible' : 'opacity-0 invisible pointer-events-none'}`}>
            <div className="min-w-[240px]">
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-3 px-6 py-4 bg-accent-primary/10 border-2 border-dashed border-accent-primary/30 rounded-3xl hover:bg-accent-primary/20 hover:border-accent-primary transition-all group mb-8"
              >
                <PlusCircle size={20} className="text-accent-primary" />
                <span className="text-sm font-bold text-accent-primary uppercase tracking-tight">새 문서 업로드</span>
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".pdf" />
              </button>

              <section className="space-y-6">
                <div className="flex items-center gap-2 px-2">
                  <div className="w-1.5 h-1.5 bg-accent-primary rounded-full shadow-[0_0_8px_var(--accent)]" />
                  <span className="text-[10px] font-black text-foreground/40 uppercase tracking-widest">문서 보관함</span>
                </div>
                <div className="space-y-2 max-h-[40vh] overflow-y-auto custom-scrollbar pr-2">
                  {indexedDocuments.map((doc, idx) => (
                    <div key={idx} className="flex items-center justify-between px-4 py-3 bg-card-bg/50 rounded-2xl border border-border-custom hover:border-accent-primary/50 transition-all group cursor-default shadow-sm">
                      <div className="flex items-center gap-3 truncate">
                        <div className="p-1.5 bg-background rounded-lg border border-border-custom">
                          <MessageSquare size={14} className="text-accent-primary" />
                        </div>
                        <span className="text-xs font-semibold truncate tracking-tight text-foreground/80">{doc}</span>
                      </div>
                      <button 
                        onClick={(e) => { e.stopPropagation(); handleDeleteDocument(doc); }}
                        className="opacity-0 group-hover:opacity-100 p-2 hover:bg-red-500/10 text-foreground/40 hover:text-red-500 rounded-xl transition-all"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>

          {isSidebarOpen && (
            <div className="pt-6 border-t border-border-custom space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <button 
                onClick={handleClearHistory}
                className="w-full flex items-center justify-center gap-2 py-2.5 text-[10px] font-black uppercase tracking-widest text-foreground/40 hover:text-red-500 transition-colors"
              >
                <Trash2 size={14} />
                Clear History
              </button>
              <div className="flex items-center justify-around bg-card-bg/50 p-1.5 rounded-2xl border border-border-custom glass-effect">
                <button onClick={() => setTheme('light')} className={`p-2.5 rounded-xl transition-all ${theme === 'light' ? 'bg-accent-primary text-white shadow-lg' : 'text-foreground/40 hover:text-foreground'}`}><Sun size={18} /></button>
                <button onClick={() => setTheme('dark')} className={`p-2.5 rounded-xl transition-all ${theme === 'dark' ? 'bg-accent-primary text-white shadow-lg' : 'text-foreground/40 hover:text-foreground'}`}><Moon size={18} /></button>
                <button onClick={() => setTheme('system')} className={`p-2.5 rounded-xl transition-all ${theme === 'system' ? 'bg-accent-primary text-white shadow-lg' : 'text-foreground/40 hover:text-foreground'}`}><Monitor size={18} /></button>
              </div>
              <input
                type="password"
                placeholder="Access Token"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full bg-card-bg/50 border border-border-custom rounded-2xl py-3 px-4 text-[10px] font-mono tracking-widest outline-none focus:border-accent-primary transition-all text-foreground/60"
              />
            </div>
          )}
        </div>
      </aside>

      <main className="flex-1 flex flex-col relative bg-background overflow-hidden">
        <div className="absolute top-[-10%] right-[-5%] w-[40%] h-[40%] bg-accent-primary/5 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-5%] left-[-5%] w-[30%] h-[30%] bg-purple-500/5 rounded-full blur-[100px] pointer-events-none" />

        <header className="px-10 py-6 flex items-center justify-between bg-background/40 backdrop-blur-xl border-b border-border-custom sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <div className="flex flex-col">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">RAG Assistant</h1>
              <span className="text-[10px] font-medium text-accent-primary uppercase tracking-widest opacity-70">PDF Intelligent Chat</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className={`w-2 h-2 rounded-full ${isSending ? 'bg-amber-500 animate-ping' : 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.4)]'}`} />
            <span className="text-[10px] font-bold uppercase tracking-widest opacity-40">{isSending ? 'Thinking...' : 'Ready'}</span>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-6 md:px-0 custom-scrollbar">
          <div className="max-w-4xl mx-auto py-16 space-y-12">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex gap-8 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-8 duration-700 ease-out`}>
                <div className={`flex gap-5 max-w-[90%] ${msg.sender === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-xl transition-transform hover:scale-110 ${
                    msg.sender === 'user' 
                      ? 'bg-gradient-to-br from-accent-primary to-blue-700 text-white rotate-3' 
                      : 'bg-sidebar border border-border-custom text-accent-primary -rotate-3'
                  }`}>
                    {msg.sender === 'user' ? <User size={22} /> : <Bot size={22} />}
                  </div>
                  <div className={`space-y-4 ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`p-6 rounded-[2rem] shadow-2xl transition-all ${
                      msg.sender === 'user' 
                        ? 'bg-accent-primary text-white rounded-tr-none' 
                        : 'bg-card-bg/40 glass-effect border border-border-custom text-foreground rounded-tl-none'
                    }`}>
                      <p className="text-[16px] leading-relaxed whitespace-pre-wrap font-medium tracking-tight">
                        {msg.text}
                      </p>
                    </div>
                    
                    {msg.sender === 'bot' && msg.references && msg.references.length > 0 && (
                      <div className="flex flex-wrap gap-2 px-2 animate-in zoom-in-95 duration-500 delay-200">
                        {msg.references.map((ref, i) => (
                          <div key={i} className="flex items-center gap-2 px-4 py-2 bg-accent-primary/5 rounded-full border border-accent-primary/20 hover:border-accent-primary transition-all cursor-default hover:bg-accent-primary/10">
                            <Hash size={14} className="text-accent-primary" />
                            <span className="text-[11px] font-bold text-accent-primary tracking-tight">
                              {ref.fileName} <span className="opacity-50 ml-1">{ref.page}p</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} className="h-32" />
          </div>
        </div>

        <div className="p-8 md:pb-16 bg-gradient-to-t from-background via-background/90 to-transparent absolute bottom-0 left-0 right-0">
          <div className="max-w-4xl mx-auto relative group">
            {jobStatus.status !== 'idle' && (
              <div className="absolute -top-12 left-6 flex items-center gap-3 bg-accent-primary/10 px-4 py-2 rounded-full border border-accent-primary/30 backdrop-blur-md animate-in slide-in-from-bottom-2 duration-300">
                {jobStatus.status === 'completed' || jobStatus.status === 'failed' ? (
                  jobStatus.status === 'completed' ? <CheckCircle2 size={16} className="text-green-500" /> : <AlertCircle size={16} className="text-red-500" />
                ) : (
                  <Loader2 size={16} className="text-accent-primary animate-spin" />
                )}
                <span className="text-[10px] font-bold text-accent-primary uppercase tracking-widest">
                  {jobStatus.message || `${jobStatus.status}${jobStatus.progress !== undefined ? ` (${jobStatus.progress}%)` : ''}`}
                </span>
              </div>
            )}
            <div className="flex items-end gap-3 bg-card-bg/60 glass-effect rounded-[2.5rem] p-3 pr-6 border-2 border-border-custom focus-within:border-accent-primary/50 transition-all shadow-[0_20px_50px_rgba(0,0,0,0.05)] group-hover:shadow-[0_20px_60px_rgba(59,130,246,0.08)]">
              <textarea
                placeholder="문서에 대해 궁금한 점을 물어보세요..."
                rows={1}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                className="flex-1 bg-transparent border-none py-4 px-6 text-[16px] outline-none resize-none placeholder:text-slate-400 font-medium"
                style={{ minHeight: '56px', maxHeight: '200px' }}
              />
              <button
                onClick={handleSendMessage}
                disabled={!inputValue.trim() || isSending}
                className={`p-4 rounded-3xl transition-all duration-300 ${
                  inputValue.trim() && !isSending 
                    ? 'bg-accent-primary text-white shadow-xl hover:scale-105 active:scale-95' 
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-400 opacity-50 cursor-not-allowed'
                }`}
              >
                {isSending ? <Loader2 size={24} className="animate-spin" /> : <Send size={24} />}
              </button>
            </div>
            <p className="text-center text-[11px] text-slate-400 mt-4 tracking-tight">
              AI는 실수할 수 있습니다. 중요한 내용은 직접 확인해 주세요.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}