import React, { useState, useEffect, useRef } from 'react';
import Heart from './components/Heart';
import { TimerStatus } from './types';

// Theme definitions with rich, multi-color gradients for visible animation
const THEMES = [
  { 
    name: 'Default', 
    value: 'linear-gradient(-45deg, #1a0b0b, #4a0404, #2e1065, #000000)',
    isAnimated: true
  },
  { 
    name: 'Sunset Vibes', 
    value: 'linear-gradient(-45deg, #ff512f, #dd2476, #ff9a9e, #1a0b0b)', 
    isAnimated: true
  },
  { 
    name: 'Deep Ocean', 
    value: 'linear-gradient(-45deg, #0f2027, #203a43, #2c5364, #000000)', 
    isAnimated: true
  },
  { 
    name: 'Pastel Blue', 
    value: 'linear-gradient(-45deg, #a1c4fd, #c2e9fb, #e0c3fc, #90f7ec, #a1c4fd)', 
    isAnimated: true
  },
  { 
    name: 'Pastel Green', 
    value: 'linear-gradient(-45deg, #84fab0, #8fd3f4, #d4fc79, #96e6a1, #84fab0)', 
    isAnimated: true
  },
  { 
    name: 'Berry Smoothie', 
    value: 'linear-gradient(-45deg, #4facfe, #00f2fe, #f093fb, #f5576c)', 
    isAnimated: true
  },
  { 
    name: 'Pastel Colors', 
    value: 'linear-gradient(-45deg, #ff9a9e, #fad0c4, #ffd1ff, #a18cd1, #ff9a9e)', 
    isAnimated: true
  },
  { 
    name: 'Plain Black', 
    value: '#000000',
    isAnimated: false
  }
];

const POSITIVE_MESSAGES = [
  "Don't forget to hydrate! 💧",
  "Take a deep breath. 🌬️",
  "Relax your shoulders. 😌",
  "You are doing amazing work! ✨",
  "Focus on progress, not perfection. 🚀",
  "A healthy heart is a happy heart. ❤️",
  "Stretch a little! 🙆",
  "Keep pushing, you're almost there! 💪",
  "Your potential is limitless. 🌟",
  "Stay calm and carry on. 🧘"
];

interface Record {
  id: number;
  label: string;
  duration: number; // in seconds
  date: string;
}

interface Task {
  id: number;
  name: string;
  duration: number; // in seconds
}

interface AlarmConfig {
  type: 'preset' | 'youtube';
  presetId: 'siren' | 'digital' | 'gentle';
  youtubeUrl: string;
  youtubeStart: number;
}

type Tab = 'tasks' | 'records';

const App: React.FC = () => {
  // Input State
  const [hours, setHours] = useState<number>(0);
  const [minutes, setMinutes] = useState<number>(5);
  const [seconds, setSeconds] = useState<number>(0);
  
  // Timer State
  const [timeLeft, setTimeLeft] = useState<number>(5 * 60);
  const [status, setStatus] = useState<TimerStatus>(TimerStatus.IDLE);
  const [themeIndex, setThemeIndex] = useState<number>(0);

  // Advanced Features State
  const [initialDuration, setInitialDuration] = useState<number>(0);
  const [heartMessage, setHeartMessage] = useState<string>("The heart is healthy");
  
  // Sidebar States
  const [activeRightTab, setActiveRightTab] = useState<Tab>('tasks');
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(false);
  const [isLeftPanelOpen, setIsLeftPanelOpen] = useState(false);

  // Alarm State
  const [alarmConfig, setAlarmConfig] = useState<AlarmConfig>({
    type: 'preset',
    presetId: 'siren',
    youtubeUrl: '',
    youtubeStart: 0
  });
  const [isYoutubePlaying, setIsYoutubePlaying] = useState(false);

  // Task Creation State
  const [newTaskName, setNewTaskName] = useState("");
  const [newTaskHours, setNewTaskHours] = useState(0);
  const [newTaskMinutes, setNewTaskMinutes] = useState(25);
  const [newTaskSeconds, setNewTaskSeconds] = useState(0);

  // Selected Task for Interaction Modal
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      const saved = localStorage.getItem('heartBeatTasks');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [records, setRecords] = useState<Record[]>(() => {
    try {
      const saved = localStorage.getItem('heartBeatRecords');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // This label auto-fills when saving a record, can be set by clicking a task
  const [recordLabel, setRecordLabel] = useState("");
  const [motivationalMessage, setMotivationalMessage] = useState(POSITIVE_MESSAGES[0]);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  
  // Audio Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const alarmNodesRef = useRef<AudioNode[]>([]); // Keep track of nodes to stop them

  // Persist data
  useEffect(() => {
    localStorage.setItem('heartBeatRecords', JSON.stringify(records));
  }, [records]);
  
  useEffect(() => {
    localStorage.setItem('heartBeatTasks', JSON.stringify(tasks));
  }, [tasks]);

  // Close menus when status changes to running
  useEffect(() => {
    if (status === TimerStatus.RUNNING) {
      setIsRightPanelOpen(false);
      setIsLeftPanelOpen(false);
    }
  }, [status]);

  // Message Rotator
  useEffect(() => {
    const interval = setInterval(() => {
      const randomMsg = POSITIVE_MESSAGES[Math.floor(Math.random() * POSITIVE_MESSAGES.length)];
      setMotivationalMessage(randomMsg);
    }, 30000); // Change every 30 seconds
    return () => clearInterval(interval);
  }, []);

  // Sync timeLeft with Inputs when not running
  useEffect(() => {
    if (status === TimerStatus.IDLE) {
      const totalSeconds = (hours * 3600) + (minutes * 60) + seconds;
      setTimeLeft(totalSeconds > 0 ? totalSeconds : 0);
    }
  }, [hours, minutes, seconds, status]);

  const initAudio = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
    return audioContextRef.current;
  };

  const stopAlarm = () => {
    // Stop Web Audio API Nodes
    alarmNodesRef.current.forEach(node => {
      try {
        if (node instanceof OscillatorNode) {
          node.stop();
          node.disconnect();
        } else {
          node.disconnect();
        }
      } catch (e) {
        // Ignore errors if already stopped
      }
    });
    alarmNodesRef.current = [];
    
    // Stop YouTube
    setIsYoutubePlaying(false);
  };

  const playWarningSound = () => {
    const ctx = initAudio();
    const now = ctx.currentTime;
    
    // Double beep
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.setValueAtTime(800, now + 0.1);
    
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.15);
    gain.gain.setValueAtTime(0.3, now + 0.2);
    gain.gain.linearRampToValueAtTime(0, now + 0.35);

    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.4);
  };

  const startContinuousAlarm = () => {
    stopAlarm(); // Ensure no duplicates
    
    // If YouTube Alarm is selected and URL is present
    if (alarmConfig.type === 'youtube' && getYoutubeId(alarmConfig.youtubeUrl)) {
      setIsYoutubePlaying(true);
      return;
    }

    // Otherwise use Audio Context Presets
    const ctx = initAudio();
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.connect(ctx.destination);
    masterGain.gain.value = 0.5;

    if (alarmConfig.presetId === 'digital') {
      // Digital Clock Beep
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(800, now);
      
      // Pulse effect via gain
      const pulseGain = ctx.createGain();
      pulseGain.connect(masterGain);
      osc.connect(pulseGain);
      
      // Simple 1 second beep loop simulation using LFO
      const lfo = ctx.createOscillator();
      lfo.type = 'square';
      lfo.frequency.value = 2; // 2 beeps per second
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 1; 
      
      lfo.connect(lfoGain);
      
      osc.start(now);
      lfo.start(now);
      // Actually, let's just use the Siren logic but modify params for different sounds
      alarmNodesRef.current.push(osc, masterGain);
      
    } else if (alarmConfig.presetId === 'gentle') {
      // Major Chord Arpeggio
      const freqs = [523.25, 659.25, 783.99]; // C Major
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        
        const g = ctx.createGain();
        g.gain.value = 0.2;
        
        // Slight detune for warmth
        osc.detune.value = i * 2;
        
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        alarmNodesRef.current.push(osc, g);
      });
      alarmNodesRef.current.push(masterGain);

    } else {
      // Siren (Default)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'square';
      lfo.type = 'sine';

      lfo.frequency.value = 2; // 2Hz wail speed
      lfoGain.gain.value = 100; // Pitch modulation depth

      osc1.frequency.value = 880; 
      osc2.frequency.value = 890; 

      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfoGain.connect(osc2.frequency);

      osc1.connect(masterGain);
      osc2.connect(masterGain);

      osc1.start(now);
      osc2.start(now);
      lfo.start(now);

      alarmNodesRef.current.push(osc1, osc2, lfo, lfoGain, masterGain);
    }
  };

  const getYoutubeId = (url: string) => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
  };

  // Timer Tick Logic
  useEffect(() => {
    if (status === TimerStatus.RUNNING) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          const newValue = prev - 1;

          // 5-minute warning check (if initial > 20 mins)
          if (newValue === 300 && initialDuration > 1200) {
            playWarningSound();
            setHeartMessage("The heart seems to feel different...");
          }

          // 1-minute warning check
          if (newValue === 60) {
            playWarningSound();
          }

          if (newValue <= 0) {
            // Timer Finished
            setStatus(TimerStatus.FINISHED);
            startContinuousAlarm();
            return 0;
          }
          return newValue;
        });
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [status, initialDuration]);

  const toggleTimer = () => {
    // If finished and clicking heart, reset (and stop alarm)
    if (status === TimerStatus.FINISHED) {
      handleReset();
      return;
    }

    // Don't start if time is 0
    if (timeLeft === 0 && status === TimerStatus.IDLE) {
      return;
    }

    if (status === TimerStatus.IDLE) {
      // STARTING
      const duration = (hours * 3600) + (minutes * 60) + seconds;
      setInitialDuration(duration);
      setHeartMessage("The heart is healthy");
      setStatus(TimerStatus.RUNNING);
      initAudio();
    } else if (status === TimerStatus.PAUSED) {
      // RESUMING
      setStatus(TimerStatus.RUNNING);
    } else if (status === TimerStatus.RUNNING) {
      // PAUSING
      setStatus(TimerStatus.PAUSED);
    }
  };

  const handleReset = () => {
    stopAlarm();
    setStatus(TimerStatus.IDLE);
    const totalSeconds = (hours * 3600) + (minutes * 60) + seconds;
    setTimeLeft(totalSeconds);
    setHeartMessage("The heart is healthy");
    setInitialDuration(0);
    setRecordLabel("");
  };

  // --- Task Manager Functions ---

  const addTask = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newTaskName.trim()) return;
    
    // Ensure duration is at least 0
    let hrs = Math.max(0, newTaskHours);
    let mins = Math.max(0, newTaskMinutes);
    let secs = Math.max(0, newTaskSeconds);
    
    // Default to 5 mins if everything is 0
    if (hrs === 0 && mins === 0 && secs === 0) mins = 5; 

    const newTask: Task = {
      id: Date.now(),
      name: newTaskName,
      duration: (hrs * 3600) + (mins * 60) + secs
    };
    setTasks(prev => [...prev, newTask]);
    
    // Reset Form
    setNewTaskName("");
    setNewTaskHours(0);
    setNewTaskMinutes(25);
    setNewTaskSeconds(0);
  };

  const deleteTask = (id: number) => {
    setTasks(prev => prev.filter(t => t.id !== id));
    setSelectedTask(null);
  };

  const loadTaskToTimer = (task: Task) => {
    setRecordLabel(task.name);
    // Calculate h/m/s from total duration
    const h = Math.floor(task.duration / 3600);
    const m = Math.floor((task.duration % 3600) / 60);
    const s = task.duration % 60;
    
    setHours(h);
    setMinutes(m);
    setSeconds(s);
    setTimeLeft(task.duration);
    
    // Auto close everything for "Ready to start" feel
    setSelectedTask(null); 
    setIsRightPanelOpen(false); 
  };

  // --- Records Functions ---

  const handleSaveRecord = () => {
    if (!recordLabel.trim()) return;
    
    const newRecord: Record = {
      id: Date.now(),
      label: recordLabel,
      duration: initialDuration,
      date: new Date().toLocaleDateString()
    };
    
    setRecords(prev => [...prev, newRecord].sort((a, b) => b.duration - a.duration));
    handleReset();
  };

  const deleteRecord = (id: number) => {
    setRecords(prev => prev.filter(r => r.id !== id));
  };

  // --- Visuals ---

  const handleBackgroundClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const isInteractive = target.closest('button, input, a, form, .interactive-area');
    
    if (!isInteractive && !isRightPanelOpen && !isLeftPanelOpen && !selectedTask) {
      setThemeIndex((prev) => (prev + 1) % THEMES.length);
    }
  };

  const handleHourChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = parseInt(e.target.value);
    if (isNaN(val)) val = 0;
    val = Math.max(0, Math.min(24, val));
    setHours(val);
  };

  const handleMinuteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = parseInt(e.target.value);
    if (isNaN(val)) val = 0;
    val = Math.max(0, Math.min(59, val));
    setMinutes(val);
  };

  const handleSecondChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = parseInt(e.target.value);
    if (isNaN(val)) val = 0;
    val = Math.max(0, Math.min(59, val));
    setSeconds(val);
  };

  const formatTime = (totalSeconds: number) => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    
    if (h > 0) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const currentTheme = THEMES[themeIndex];
  const isPastel = [3, 4, 5, 6].includes(themeIndex);
  
  // Theme Variables
  const textColor = isPastel ? 'text-gray-900' : 'text-white';
  const subTextColor = isPastel ? 'text-gray-600' : 'text-white/60';
  const borderColor = isPastel ? 'border-gray-500/30' : 'border-white/20';
  const panelBg = isPastel ? 'bg-white/60 border-white/40 shadow-xl' : 'bg-black/40 border-white/10 shadow-2xl';
  const inputBg = isPastel ? 'bg-white/70 focus:bg-white' : 'bg-white/5 focus:bg-white/10';

  return (
    // Use dvh (Dynamic Viewport Height) for mobile browser support
    <div 
      className="min-h-[100dvh] w-full flex flex-col overflow-hidden relative transition-all duration-1000 ease-in-out selection:bg-red-500/30 selection:text-current"
      style={{ 
        background: currentTheme.value,
        backgroundSize: currentTheme.isAnimated ? '400% 400%' : 'auto',
        animation: currentTheme.isAnimated ? 'gradientBG 15s ease infinite' : 'none'
      }}
      onClick={handleBackgroundClick}
    >
      <style>{`
        @keyframes gradientBG {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fadeIn 0.4s ease-out forwards;
        }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(155, 155, 155, 0.2); border-radius: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(155, 155, 155, 0.4); }
      `}</style>

      {/* Background Ambience */}
      <div className="absolute inset-0 pointer-events-none mix-blend-overlay opacity-30 z-0">
        <div className="absolute top-[10%] left-[20%] w-[30%] h-[30%] bg-white/10 rounded-full blur-[100px]" />
      </div>
      
      {/* Hidden YouTube Player */}
      {isYoutubePlaying && alarmConfig.type === 'youtube' && (
        <div className="fixed top-0 left-0 w-1 h-1 opacity-0 pointer-events-none overflow-hidden">
          <iframe 
            width="560" 
            height="315" 
            src={`https://www.youtube.com/embed/${getYoutubeId(alarmConfig.youtubeUrl)}?autoplay=1&start=${alarmConfig.youtubeStart}&controls=0&loop=1`} 
            title="Alarm" 
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          ></iframe>
        </div>
      )}

      {/* Header */}
      <header className="relative z-20 w-full pt-6 md:pt-8 pb-2 flex justify-center items-center min-h-[50px] md:min-h-[60px] px-4 text-center">
         <p className={`text-xs md:text-sm lg:text-base font-medium tracking-widest uppercase opacity-90 animate-pulse ${textColor}`}>
            {motivationalMessage}
         </p>
      </header>

      {/* Sidebar Toggle Buttons (Always visible when not running to ensure access) */}
      <div className={`fixed top-4 left-4 z-50 transition-opacity duration-300 ${status === TimerStatus.RUNNING ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
        <button 
          onClick={(e) => { e.stopPropagation(); setIsLeftPanelOpen(!isLeftPanelOpen); setIsRightPanelOpen(false); }}
          className={`p-3 rounded-full shadow-lg backdrop-blur-md transition-all active:scale-90 border hover:scale-105 interactive-area
            ${isPastel ? 'bg-white/60 text-gray-800 border-white/40' : 'bg-black/40 text-white border-white/10'}
          `}
          title="Alarm Settings"
        >
          <span className="text-xl leading-none block">🔔</span>
        </button>
      </div>

      <div className={`fixed top-4 right-4 z-50 transition-opacity duration-300 ${status === TimerStatus.RUNNING ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
        <button 
          onClick={(e) => { e.stopPropagation(); setIsRightPanelOpen(!isRightPanelOpen); setIsLeftPanelOpen(false); }}
          className={`p-3 rounded-full shadow-lg backdrop-blur-md transition-all active:scale-90 border hover:scale-105 interactive-area
            ${isPastel ? 'bg-white/60 text-gray-800 border-white/40' : 'bg-black/40 text-white border-white/10'}
          `}
          title="Tasks & Records"
        >
          <span className="text-xl leading-none block">{isRightPanelOpen ? '✕' : '📋'}</span>
        </button>
      </div>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-start w-full max-w-4xl px-4 mx-auto pt-4 md:pt-10">
        
        {/* Status Message */}
        <div className={`mb-4 md:mb-6 text-center transition-all duration-500 h-8 flex items-center justify-center`}>
          <h2 className={`text-base md:text-xl font-medium tracking-wider uppercase transition-transform duration-300
            ${status === TimerStatus.RUNNING ? 'scale-105' : 'scale-100'}
            ${status === TimerStatus.FINISHED ? 'animate-pulse text-red-600 font-bold' : ''}
            ${isPastel ? 'text-gray-800' : 'text-white/90'}
          `}>
             {status === TimerStatus.FINISHED ? "HEART FAILURE DETECTED" : heartMessage}
          </h2>
        </div>

        {/* The Heart */}
        <div className="interactive-area mb-6 md:mb-8">
          <Heart 
            status={status} 
            timeLeft={timeLeft}
            timeDisplay={formatTime(timeLeft)} 
            onClick={toggleTimer} 
          />
        </div>

        {/* Timer Controls - Fixed to Bottom Slide Drawer */}
        <div 
          className={`
            fixed bottom-12 left-1/2 -translate-x-1/2
            w-full max-w-[300px] md:max-w-[380px] interactive-area p-5 rounded-3xl border backdrop-blur-xl transition-all duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] z-50
            ${panelBg} ${textColor}
            ${status === TimerStatus.RUNNING 
              ? 'translate-y-[150%] opacity-0 pointer-events-none' 
              : 'translate-y-0 opacity-100'}
          `}
        >
          {status === TimerStatus.FINISHED ? (
              // SAVE RECORD UI
              <div className="w-full flex flex-col items-center space-y-4 animate-fade-in">
                <h3 className="uppercase tracking-widest font-bold text-red-500 text-xs">Session Ended</h3>
                <input 
                  type="text" 
                  placeholder="Task / Label" 
                  value={recordLabel}
                  onChange={(e) => setRecordLabel(e.target.value)}
                  className={`w-full bg-transparent border-b p-2 text-center text-lg focus:outline-none ${borderColor} ${textColor} placeholder-opacity-50 font-medium`}
                  autoFocus
                />
                <div className="flex space-x-2 w-full">
                  <button 
                    onClick={handleSaveRecord}
                    className="flex-1 bg-red-500 hover:bg-red-600 text-white py-2 rounded-xl font-semibold text-xs transition-colors shadow-lg active:scale-95 uppercase tracking-wide"
                  >
                    Save
                  </button>
                  <button 
                    onClick={handleReset}
                    className={`flex-1 py-2 rounded-xl font-semibold text-xs transition-colors active:scale-95 uppercase tracking-wide ${isPastel ? 'bg-gray-200 hover:bg-gray-300' : 'bg-white/10 hover:bg-white/20'}`}
                  >
                    Discard
                  </button>
                </div>
              </div>
           ) : (
              // TIMER SETUP UI
              <div className="flex flex-col items-center">
                <label className={`text-[10px] uppercase tracking-[0.2em] font-bold mb-3 ${subTextColor}`}>
                  Duration
                </label>
                
                <div className="flex items-center justify-center space-x-1 md:space-x-3 mb-4 w-full">
                    
                    {/* Hours */}
                    <div className="flex flex-col items-center flex-1">
                      <input 
                        type="number" 
                        min="0"
                        max="24"
                        value={hours.toString()}
                        onChange={handleHourChange}
                        className={`w-full h-12 md:h-16 rounded-2xl text-center text-2xl md:text-4xl font-bold focus:outline-none transition-colors ${inputBg}`}
                      />
                      <span className={`text-[9px] uppercase mt-2 font-medium tracking-wider opacity-60`}>Hrs</span>
                    </div>

                    <span className={`text-xl md:text-2xl font-light pb-6 opacity-40`}>:</span>

                    {/* Minutes */}
                    <div className="flex flex-col items-center flex-1">
                      <input 
                        type="number" 
                        min="0"
                        max="59"
                        value={minutes.toString()}
                        onChange={handleMinuteChange}
                        className={`w-full h-12 md:h-16 rounded-2xl text-center text-2xl md:text-4xl font-bold focus:outline-none transition-colors ${inputBg}`}
                      />
                      <span className={`text-[9px] uppercase mt-2 font-medium tracking-wider opacity-60`}>Mins</span>
                    </div>

                    <span className={`text-xl md:text-2xl font-light pb-6 opacity-40`}>:</span>

                    {/* Seconds */}
                    <div className="flex flex-col items-center flex-1">
                      <input 
                        type="number" 
                        min="0" 
                        max="59"
                        value={seconds.toString().padStart(2, '0')}
                        onChange={handleSecondChange}
                        className={`w-full h-12 md:h-16 rounded-2xl text-center text-2xl md:text-4xl font-bold focus:outline-none transition-colors ${inputBg}`}
                      />
                      <span className={`text-[9px] uppercase mt-2 font-medium tracking-wider opacity-60`}>Secs</span>
                    </div>
                </div>

                <button 
                  onClick={handleReset}
                  className={`px-6 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all transform active:scale-95 opacity-60 hover:opacity-100
                    ${isPastel ? 'bg-black/5 hover:bg-black/10' : 'bg-white/10 hover:bg-white/20'}
                  `}
                >
                  Reset
                </button>
              </div>
           )}
        </div>
      </main>

      {/* LEFT SIDEBAR: Alarm Settings */}
      <aside className={`
        fixed top-0 left-0 h-[100dvh] w-80 max-w-[85vw]
        transform transition-transform duration-500 ease-in-out z-40 overflow-hidden interactive-area
        border-r backdrop-blur-2xl shadow-2xl flex flex-col p-6 pt-20
        ${status === TimerStatus.RUNNING ? '-translate-x-[150%]' : ''}
        ${!isLeftPanelOpen && status !== TimerStatus.RUNNING ? '-translate-x-full md:-translate-x-[calc(100%-10px)] md:hover:translate-x-0' : ''}
        ${isLeftPanelOpen && status !== TimerStatus.RUNNING ? 'translate-x-0' : ''}
        ${panelBg} ${borderColor} ${textColor}
      `}>
         <h3 className="text-xs uppercase tracking-widest font-bold mb-6 opacity-70 border-b pb-2 border-current">Alarm Settings</h3>
         
         <div className="space-y-6 overflow-y-auto custom-scrollbar flex-1">
            {/* Alarm Type Selection */}
            <div className="space-y-3">
              <label className="text-xs font-bold uppercase opacity-80">Sound Source</label>
              <div className="flex p-1 rounded-xl bg-black/5 space-x-1">
                 <button 
                   onClick={() => setAlarmConfig(prev => ({ ...prev, type: 'preset' }))}
                   className={`flex-1 py-2 text-[10px] font-bold uppercase rounded-lg transition-all ${alarmConfig.type === 'preset' ? (isPastel ? 'bg-white shadow' : 'bg-white/20 shadow') : 'opacity-50'}`}
                 >
                   Preset
                 </button>
                 <button 
                   onClick={() => setAlarmConfig(prev => ({ ...prev, type: 'youtube' }))}
                   className={`flex-1 py-2 text-[10px] font-bold uppercase rounded-lg transition-all ${alarmConfig.type === 'youtube' ? (isPastel ? 'bg-white shadow' : 'bg-white/20 shadow') : 'opacity-50'}`}
                 >
                   YouTube
                 </button>
              </div>
            </div>

            {/* Presets UI */}
            {alarmConfig.type === 'preset' && (
               <div className="space-y-2">
                 <label className="text-xs font-bold uppercase opacity-80">Select Sound</label>
                 {[
                   { id: 'siren', label: 'Emergency Siren' },
                   { id: 'digital', label: 'Digital Clock' },
                   { id: 'gentle', label: 'Gentle Chime' }
                 ].map((opt) => (
                   <button
                     key={opt.id}
                     onClick={() => setAlarmConfig(prev => ({ ...prev, presetId: opt.id as any }))}
                     className={`w-full text-left p-3 rounded-xl border transition-all text-xs font-medium
                       ${alarmConfig.presetId === opt.id 
                         ? (isPastel ? 'bg-blue-500/10 border-blue-500' : 'bg-red-500/20 border-red-500') 
                         : 'border-transparent hover:bg-black/5'}
                     `}
                   >
                     {opt.label}
                   </button>
                 ))}
               </div>
            )}

            {/* YouTube UI */}
            {alarmConfig.type === 'youtube' && (
               <div className="space-y-4">
                 <div className="space-y-2">
                   <label className="text-xs font-bold uppercase opacity-80">YouTube Link</label>
                   <input 
                      type="text" 
                      placeholder="Paste video URL..."
                      value={alarmConfig.youtubeUrl}
                      onChange={(e) => setAlarmConfig(prev => ({ ...prev, youtubeUrl: e.target.value }))}
                      className={`w-full p-3 rounded-xl text-xs ${inputBg} border border-transparent focus:border-current outline-none`}
                   />
                 </div>
                 <div className="space-y-2">
                   <label className="text-xs font-bold uppercase opacity-80">Start Time (Sec)</label>
                   <input 
                      type="number" 
                      placeholder="0"
                      value={alarmConfig.youtubeStart}
                      onChange={(e) => setAlarmConfig(prev => ({ ...prev, youtubeStart: Number(e.target.value) }))}
                      className={`w-full p-3 rounded-xl text-xs ${inputBg} border border-transparent focus:border-current outline-none`}
                   />
                 </div>
                 <p className="text-[10px] opacity-60 leading-relaxed">
                   Note: Audio will play automatically when timer ends. Ensure your browser allows autoplay.
                 </p>
               </div>
            )}
         </div>
      </aside>

      {/* RIGHT SIDEBAR: Task Manager & Leaderboard */}
      <aside className={`
        fixed top-0 right-0 h-[100dvh] w-80 max-w-[85vw]
        transform transition-transform duration-500 ease-in-out z-40 overflow-hidden interactive-area
        border-l backdrop-blur-2xl shadow-2xl flex flex-col
        ${status === TimerStatus.RUNNING ? 'translate-x-[150%]' : ''} 
        /* Mobile: Controlled by isRightPanelOpen. Desktop: Peek (translate-x) and Hover */
        ${!isRightPanelOpen && status !== TimerStatus.RUNNING ? 'translate-x-full md:translate-x-[calc(100%-10px)] md:hover:translate-x-0' : ''}
        ${isRightPanelOpen && status !== TimerStatus.RUNNING ? 'translate-x-0' : ''}
        ${panelBg} ${borderColor} ${textColor}
      `}>
        
        {/* Tabs */}
        <div className="flex border-b pt-20 md:pt-14 border-current border-opacity-10">
          <button 
            onClick={() => setActiveRightTab('tasks')}
            className={`flex-1 py-4 text-xs font-bold uppercase tracking-widest transition-colors
              ${activeRightTab === 'tasks' ? 'opacity-100 border-b-2 border-current' : 'opacity-40 hover:opacity-80'}
            `}
          >
            Tasks
          </button>
          <button 
            onClick={() => setActiveRightTab('records')}
            className={`flex-1 py-4 text-xs font-bold uppercase tracking-widest transition-colors
              ${activeRightTab === 'records' ? 'opacity-100 border-b-2 border-current' : 'opacity-40 hover:opacity-80'}
            `}
          >
            Records
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 pb-20 md:pb-4">
          
          {/* TASKS TAB */}
          {activeRightTab === 'tasks' && (
            <div className="space-y-4">
              <form onSubmit={addTask} className={`p-4 rounded-2xl space-y-3 ${isPastel ? 'bg-white/30' : 'bg-white/5'}`}>
                <h4 className="text-[10px] uppercase tracking-widest font-bold opacity-60">Create Task</h4>
                
                <input 
                  type="text" 
                  placeholder="Task Name" 
                  value={newTaskName}
                  onChange={(e) => setNewTaskName(e.target.value)}
                  className={`w-full py-2 px-3 rounded-lg text-sm focus:outline-none placeholder-current placeholder-opacity-40 ${inputBg}`}
                />
                
                <div className="flex space-x-1">
                   {/* Hours Input */}
                   <div className="flex-1 relative">
                      <input 
                        type="number" 
                        min="0" 
                        max="24"
                        placeholder="Hr"
                        value={newTaskHours}
                        onChange={(e) => setNewTaskHours(Number(e.target.value))}
                        className={`w-full py-2 px-1 rounded-lg text-sm text-center focus:outline-none ${inputBg}`}
                      />
                      <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[9px] opacity-50">H</span>
                   </div>

                   {/* Mins Input */}
                   <div className="flex-1 relative">
                      <input 
                        type="number" 
                        min="0" 
                        placeholder="Min"
                        value={newTaskMinutes}
                        onChange={(e) => setNewTaskMinutes(Number(e.target.value))}
                        className={`w-full py-2 px-1 rounded-lg text-sm text-center focus:outline-none ${inputBg}`}
                      />
                      <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[9px] opacity-50">M</span>
                   </div>

                   {/* Secs Input */}
                   <div className="flex-1 relative">
                      <input 
                        type="number" 
                        min="0" 
                        max="59" 
                        placeholder="Sec"
                        value={newTaskSeconds}
                        onChange={(e) => setNewTaskSeconds(Number(e.target.value))}
                        className={`w-full py-2 px-1 rounded-lg text-sm text-center focus:outline-none ${inputBg}`}
                      />
                      <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[9px] opacity-50">S</span>
                   </div>

                   <button 
                    type="submit"
                    disabled={!newTaskName.trim()}
                    className={`px-3 rounded-lg font-bold text-lg leading-none transition-colors 
                      ${!newTaskName.trim() ? 'opacity-30 cursor-not-allowed' : 'hover:bg-opacity-80 opacity-100'}
                      ${isPastel ? 'bg-blue-500 text-white' : 'bg-white/20 text-white'}
                    `}
                   >
                    +
                   </button>
                </div>
              </form>

              <div className="space-y-2">
                {tasks.length === 0 && (
                   <div className="text-center opacity-40 text-xs mt-10">No tasks yet.</div>
                )}
                {tasks.map(task => (
                  <div 
                    key={task.id} 
                    onClick={() => setSelectedTask(task)}
                    className={`
                      group flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all border border-transparent
                      ${recordLabel === task.name 
                        ? (isPastel ? 'bg-blue-500/10 border-blue-500/30' : 'bg-red-500/10 border-red-500/30') 
                        : (isPastel ? 'hover:bg-white/50' : 'hover:bg-white/10')}
                    `}
                  >
                    <div className="flex flex-col">
                       <span className="text-sm font-semibold truncate">{task.name}</span>
                       <span className="text-[10px] opacity-50 font-mono tracking-wider">Duration: {formatTime(task.duration || 0)}</span>
                    </div>
                    
                    <span className="text-xs opacity-40 group-hover:opacity-100 transition-opacity">
                      •••
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* RECORDS TAB */}
          {activeRightTab === 'records' && (
            <div className="space-y-2">
               {records.length === 0 && (
                   <div className="text-center opacity-40 text-xs mt-10">No records yet.</div>
                )}
               {records.map((rec, index) => (
                 <div key={rec.id} className={`flex items-center justify-between p-3 rounded-xl group transition-all duration-200 ${isPastel ? 'hover:bg-white/60' : 'hover:bg-white/10'}`}>
                    <div className="flex items-center space-x-3">
                       <div className={`
                          w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold min-w-[1.5rem]
                          ${index === 0 ? 'bg-yellow-400 text-yellow-900' : 
                            index === 1 ? 'bg-gray-300 text-gray-800' : 
                            index === 2 ? 'bg-amber-600 text-amber-100' : 
                            'bg-transparent border border-current opacity-60'}
                       `}>
                         {index + 1}
                       </div>
                       <div className="flex flex-col">
                         <span className={`font-semibold text-xs`}>{rec.label}</span>
                         <span className={`text-[9px] opacity-60`}>{rec.date}</span>
                       </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`font-mono text-xs font-bold`}>
                        {formatTime(rec.duration)}
                      </span>
                      <button 
                        onClick={() => deleteRecord(rec.id)}
                        className="opacity-100 md:opacity-0 md:group-hover:opacity-100 text-red-400 hover:text-red-600 px-1"
                      >
                        ×
                      </button>
                    </div>
                 </div>
               ))}
            </div>
          )}
        </div>
      </aside>
      
      {/* Footer Hint */}
      <footer className="fixed bottom-2 w-full text-center z-10 pointer-events-none">
        <div className={`text-[9px] uppercase tracking-widest opacity-30 transition-opacity hover:opacity-80 ${textColor}`}>
          Tap background to change theme
        </div>
      </footer>

      {/* Task Interaction Modal */}
      {selectedTask && (
         <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in interactive-area" onClick={() => setSelectedTask(null)}>
            <div className={`
               w-full max-w-sm rounded-3xl p-6 shadow-2xl transform transition-all
               ${panelBg} ${textColor}
            `} onClick={(e) => e.stopPropagation()}>
               <div className="text-center space-y-4">
                  <h3 className="text-xs uppercase tracking-widest opacity-60 font-bold">Manage Task</h3>
                  <div>
                    <h2 className="text-2xl font-bold truncate">{selectedTask.name}</h2>
                    <p className="text-3xl font-mono mt-2 font-light">{formatTime(selectedTask.duration)}</p>
                  </div>
                  
                  <div className="flex flex-col space-y-3 pt-4">
                     <button 
                       onClick={() => loadTaskToTimer(selectedTask)}
                       className={`w-full py-3 rounded-xl font-bold uppercase tracking-widest text-sm transition-transform active:scale-95 shadow-lg
                         ${isPastel ? 'bg-blue-500 text-white hover:bg-blue600' : 'bg-white text-black hover:bg-gray-200'}
                       `}
                     >
                       Set Timer for Task
                     </button>
                     <button 
                       onClick={() => deleteTask(selectedTask.id)}
                       className="w-full py-3 rounded-xl font-bold uppercase tracking-widest text-sm text-red-500 hover:bg-red-500/10 transition-colors"
                     >
                       Remove Task
                     </button>
                  </div>
               </div>
            </div>
         </div>
      )}

      {/* Overlay for mobile sidebars */}
      {(isRightPanelOpen || isLeftPanelOpen) && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-30 animate-fade-in"
          onClick={() => { setIsRightPanelOpen(false); setIsLeftPanelOpen(false); }}
        />
      )}
    </div>
  );
};

export default App;