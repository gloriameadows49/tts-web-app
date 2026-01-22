import React, { useState, useEffect, useRef, useCallback } from 'react';
import { generateSpeech, GeminiError } from './services/geminiService';
import { decodeBase64, decodeAudioData, createWavBlob } from './utils/audioUtils';
import WaveformVisualizer from './components/WaveformVisualizer';
import { VoiceName } from './types';
import { 
  StopIcon, 
  SparklesIcon, 
  SpeakerWaveIcon,
  MicrophoneIcon,
  AdjustmentsHorizontalIcon,
  PlayCircleIcon,
  FaceSmileIcon,
  ArrowUpTrayIcon,
  ArrowDownTrayIcon,
  UserIcon
} from '@heroicons/react/24/solid';

// Style Templates used for "Emotion/Tone"
const STYLE_PROMPTS: Record<string, string> = {
  "Engaging": "( voice tone - engaging tone, Quick, stylish cuts )",
  "Natural": "( voice tone - clear, natural, conversational, neutral pace )",
  "Happy": "( voice tone - cheerful, optimistic, energetic, smiling )",
  "Roast": "( voice tone - sarcastic, mocking, playful, roast style )",
  "Angry": "( voice tone - furious, aggressive, loud, intense )",
  "Sad": "( voice tone - heartbreaking, crying, melancholic, slow )",
  "Funny": "( voice tone - humorous, comedic, witty, playful )",
  "Dramatic": "( voice tone - dramatic, intense, movie trailer style )",
  "Calm": "( voice tone - soft, calm, soothing, slow pace )",
  "Mystery": "( voice tone - mysterious, whispery, slow, suspenseful )",
  "Hindi Flow": "( voice tone - clear hindi storytelling, expressive, moderate pace )",
  "Hindi Soft": "( voice tone - soft spoken hindi, calm, soothing, slow pace )",
  "Hindi Drama": "( voice tone - dramatic hindi, intense, deep, movie trailer style )",
  "Hindi Happy": "( voice tone - cheerful hindi, optimistic, energetic, smiling )",
  "Hindi Action": "( voice tone - intense hindi, fast, aggressive, action movie style )"
};

interface VoicePersona {
  id: string;
  name: string;
  voiceId: VoiceName;
  gender: 'Male' | 'Female';
  description: string;
  defaultStyle: string;
  previewText: string;
}

const PERSONAS: VoicePersona[] = [
  // English Personas
  { 
    id: 'puck_eng', name: 'Puck', voiceId: VoiceName.Puck, gender: 'Male', 
    description: 'The Classic Narrator', defaultStyle: 'Engaging',
    previewText: "Hello, I am Puck. I can tell your story with clarity and wit."
  },
  { 
    id: 'charon_eng', name: 'Charon', voiceId: VoiceName.Charon, gender: 'Male', 
    description: 'Deep & Dramatic', defaultStyle: 'Dramatic',
    previewText: "I am Charon. My voice is deep, resonant, and perfect for drama."
  },
  { 
    id: 'kore_eng', name: 'Kore', voiceId: VoiceName.Kore, gender: 'Female', 
    description: 'Calm & Soothing', defaultStyle: 'Calm',
    previewText: "Hi, I'm Kore. I bring a gentle and soothing presence to your words."
  },
  { 
    id: 'fenrir_eng', name: 'Fenrir', voiceId: VoiceName.Fenrir, gender: 'Male', 
    description: 'Intense & Strong', defaultStyle: 'Angry',
    previewText: "I am Fenrir. When you need intensity and power, choose me."
  },
  { 
    id: 'zephyr_eng', name: 'Zephyr', voiceId: VoiceName.Zephyr, gender: 'Female', 
    description: 'Bright & Energetic', defaultStyle: 'Happy',
    previewText: "Hello! I'm Zephyr. I'm full of energy and ready to engage your audience!"
  },
  // Creative / Specialized Personas
  { 
    id: 'orion_eng', name: 'Orion', voiceId: VoiceName.Charon, gender: 'Male', 
    description: 'Sci-Fi / Futurist', defaultStyle: 'Dramatic',
    previewText: "Greetings. I am Orion. I speak of the stars and the future that awaits."
  },
  { 
    id: 'luna_eng', name: 'Luna', voiceId: VoiceName.Kore, gender: 'Female', 
    description: 'Bedtime Stories', defaultStyle: 'Calm',
    previewText: "Hush now. I am Luna, here to guide you into a world of dreams."
  },
  { 
    id: 'jasper_eng', name: 'Jasper', voiceId: VoiceName.Fenrir, gender: 'Male', 
    description: 'Noir Detective', defaultStyle: 'Mystery',
    previewText: "The name's Jasper. It was a rainy night when the trouble started..."
  },
  { 
    id: 'maya_eng', name: 'Maya', voiceId: VoiceName.Zephyr, gender: 'Female', 
    description: 'Lifestyle Vlogger', defaultStyle: 'Happy',
    previewText: "Hey guys! Maya here. Today we're going to talk about living your best life!"
  },
  // Hindi Personas
  { 
    id: 'aarav_hin', name: 'Aarav', voiceId: VoiceName.Puck, gender: 'Male', 
    description: 'Hindi Storyteller', defaultStyle: 'Hindi Flow',
    previewText: "Namaste, main Aarav hoon. Main aapki kahani ko bade dil se sunaoonga."
  },
  { 
    id: 'vihaan_hin', name: 'Vihaan', voiceId: VoiceName.Charon, gender: 'Male', 
    description: 'Hindi Deep/News', defaultStyle: 'Hindi Drama',
    previewText: "Swagat hai. Mera naam Vihaan hai, aur meri awaaz mein gehraayi hai."
  },
  { 
    id: 'diya_hin', name: 'Diya', voiceId: VoiceName.Kore, gender: 'Female', 
    description: 'Hindi Soft/Poetic', defaultStyle: 'Hindi Soft',
    previewText: "Namaste. Main Diya. Meri awaaz shant aur sukoon dene wali hai."
  },
  { 
    id: 'arjun_hin', name: 'Arjun', voiceId: VoiceName.Fenrir, gender: 'Male', 
    description: 'Hindi Action', defaultStyle: 'Hindi Action',
    previewText: "Main hoon Arjun. Agar kahani mein josh chahiye, toh mujhe chuniye."
  },
  { 
    id: 'ananya_hin', name: 'Ananya', voiceId: VoiceName.Zephyr, gender: 'Female', 
    description: 'Hindi Bright', defaultStyle: 'Hindi Happy',
    previewText: "Hello! Main Ananya hoon. Main aapki baaton mein nayi jaan daal sakti hoon!"
  },
  { 
    id: 'rohan_hin', name: 'Rohan', voiceId: VoiceName.Puck, gender: 'Male', 
    description: 'Hindi Vlog/Casual', defaultStyle: 'Hindi Happy',
    previewText: "Hey doston! Main Rohan. Chalo aaj kuch naya karte hain!"
  }
];

const DEFAULT_SCRIPT = `( voice tone - clear hindi storytelling, expressive, moderate pace )

Video pe ek like zaroor gira do agar aap curious ho gaye ho... kyunki yahan se bas aur andhera hota hai.

Chalo, main aapko le chalta hoon The Dutchman ke andar. Yeh ek adaptation hai, ek reinvention hai... aur ek trap bhi. Sab kuch ek saath.

Maine ise experience kiya Clay ki nazar se. Jise Andy A. Holland ne play kiya hai. Aur shuru se hi, Clay aisa lagta hai jaise sabne milkar use mould kiya hai... khud usne nahi.`;

const App: React.FC = () => {
  const [text, setText] = useState<string>(DEFAULT_SCRIPT);
  
  // State now tracks the Persona ID
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>('aarav_hin');
  const [selectedStyle, setSelectedStyle] = useState<string>("Hindi Flow");
  const [voiceGender, setVoiceGender] = useState<'All' | 'Male' | 'Female'>('All');
  
  const [isLoading, setIsLoading] = useState(false);
  const [previewState, setPreviewState] = useState<{personaId: string, status: 'loading' | 'playing'} | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<{message: string, type: string} | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);

  // Audio Adjustments State
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [pitchShift, setPitchShift] = useState<number>(0);

  // Audio Context Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedPersona = PERSONAS.find(p => p.id === selectedPersonaId) || PERSONAS[0];

  // Cleanup
  useEffect(() => {
    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  // Update Style in Text
  const applyStyle = (styleKey: string) => {
    setSelectedStyle(styleKey);
    const instruction = STYLE_PROMPTS[styleKey];
    
    // Regex to find existing instruction in ( ... ) at start of string
    const regex = /^\( voice tone - .*? \)\n+/;
    
    if (regex.test(text)) {
      setText(text.replace(regex, `${instruction}\n\n`));
    } else {
      setText(`${instruction}\n\n${text}`);
    }
  };

  const handlePersonaChange = (persona: VoicePersona) => {
      setSelectedPersonaId(persona.id);
      // Automatically apply the persona's default style when switching
      applyStyle(persona.defaultStyle);
  };

  const handleGenderChange = (gender: 'All' | 'Male' | 'Female') => {
    setVoiceGender(gender);
    if (gender !== 'All') {
        const currentGender = selectedPersona.gender;
        if (currentGender !== gender) {
            const firstMatch = PERSONAS.find(p => p.gender === gender);
            if (firstMatch) handlePersonaChange(firstMatch);
        }
    }
  };

  // Real-time Audio Parameter Updates
  useEffect(() => {
    if (sourceNodeRef.current) {
        try {
            sourceNodeRef.current.playbackRate.value = playbackSpeed;
            sourceNodeRef.current.detune.value = pitchShift * 100;
        } catch (e) {
            console.error("Error updating audio params", e);
        }
    }
  }, [playbackSpeed, pitchShift]);

  const stopAudio = useCallback(() => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch (e) {
        // Ignore
      }
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const playAudioBuffer = async (audioBuffer: AudioBuffer) => {
      // Setup Context
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
            sampleRate: 24000
        });
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') await ctx.resume();

      // Create Nodes
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.playbackRate.value = playbackSpeed;
      source.detune.value = pitchShift * 100;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;

      source.connect(analyser);
      analyser.connect(ctx.destination);

      sourceNodeRef.current = source;
      analyserRef.current = analyser;
      setAnalyserNode(analyser);

      source.onended = () => setIsPlaying(false);
      source.start(0);
      setIsPlaying(true);
  };

  const handleGenerateAndPlay = async () => {
    setError(null);
    setAudioBlob(null);
    stopAudio();
    setIsLoading(true);

    try {
      // Use the underlying voiceId of the selected persona
      const base64Audio = await generateSpeech(text, selectedPersona.voiceId);
      if (!base64Audio) throw new Error("No data received");
      
      const rawBytes = decodeBase64(base64Audio);
      
      const wav = createWavBlob(rawBytes, 24000, 1);
      setAudioBlob(wav);

      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
            sampleRate: 24000
        });
      }
      const audioBuffer = await decodeAudioData(rawBytes, audioContextRef.current, 24000);
      
      await playAudioBuffer(audioBuffer);

    } catch (err: any) {
      console.error(err);
      if (err instanceof GeminiError) {
          setError({ message: err.message, type: err.code });
      } else {
          setError({ message: err.message || "An unexpected error occurred.", type: "UNKNOWN" });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleVoicePreview = async (persona: VoicePersona, e: React.MouseEvent) => {
    e.stopPropagation();

    // If currently previewing this persona and playing, stop it.
    if (previewState?.personaId === persona.id && previewState?.status === 'playing') {
        stopAudio();
        setPreviewState(null);
        return;
    }
    
    if (previewState?.status === 'loading') return;

    stopAudio();
    setPreviewState({ personaId: persona.id, status: 'loading' });

    try {
      // Use the persona's specific preview text (includes greeting in correct language)
      // Also prepend the style prompt for the preview to ensure it sounds right
      const styleInstruction = STYLE_PROMPTS[persona.defaultStyle];
      const previewScript = `${styleInstruction}\n\n${persona.previewText}`;

      const base64Audio = await generateSpeech(previewScript, persona.voiceId);
      
      if (base64Audio) {
         const rawBytes = decodeBase64(base64Audio);
         if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
         }
         const ctx = audioContextRef.current;
         if (ctx.state === 'suspended') await ctx.resume();

         const audioBuffer = await decodeAudioData(rawBytes, ctx, 24000);
         
         const source = ctx.createBufferSource();
         source.buffer = audioBuffer;
         source.connect(ctx.destination);
         
         sourceNodeRef.current = source;
         
         source.onended = () => {
             setPreviewState(null);
             sourceNodeRef.current = null;
         };
         
         source.start(0);
         setPreviewState({ personaId: persona.id, status: 'playing' });
      } else {
         setPreviewState(null);
      }
    } catch (err) {
      console.error("Preview failed", err);
      setPreviewState(null);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    stopAudio();
    setAudioBlob(null);
    setIsLoading(true);
    setError(null);

    try {
        const arrayBuffer = await file.arrayBuffer();
        setAudioBlob(file);

        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
                sampleRate: 24000 
            });
        }
        const ctx = audioContextRef.current;
        if (ctx.state === 'suspended') await ctx.resume();

        const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
        await playAudioBuffer(audioBuffer);
        
    } catch (err) {
        console.error("File upload error", err);
        setError({ message: "Failed to load audio file. Please use a valid audio format (MP3, WAV).", type: "UPLOAD_ERROR" });
    } finally {
        setIsLoading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const triggerUpload = () => {
    fileInputRef.current?.click();
  };

  const handleDownload = () => {
    if (!audioBlob) return;
    const url = URL.createObjectURL(audioBlob);
    const a = document.createElement('a');
    a.href = url;
    
    let extension = 'wav';
    if (audioBlob.type === 'audio/mpeg') extension = 'mp3';
    else if (audioBlob.type === 'audio/ogg') extension = 'ogg';

    a.download = `narrative-studio-output.${extension}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-studio-900 text-slate-100 font-sans selection:bg-indigo-500 selection:text-white flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 bg-studio-900/50 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
             <div className="p-2 bg-indigo-600 rounded-lg">
                <SpeakerWaveIcon className="w-6 h-6 text-white" />
             </div>
             <div>
                <h1 className="text-xl font-bold tracking-tight">Narrative Studio</h1>
                <p className="text-xs text-slate-400">Powered by Gemini 2.5 Flash TTS</p>
             </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs font-mono bg-slate-800 px-2 py-1 rounded text-indigo-400">API: Connected</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow container mx-auto px-6 py-8 max-w-5xl grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Col: Controls & Input */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Script Input */}
          <div className={`bg-slate-800/50 border rounded-2xl p-1 overflow-hidden shadow-xl transition-all ${
              error?.type === 'INVALID_INPUT' ? 'border-red-500/50 ring-2 ring-red-500/20' : 'border-slate-700 focus-within:ring-2 focus-within:ring-indigo-500/50'
          }`}>
             <div className="px-4 py-2 bg-slate-900/50 border-b border-slate-700/50 flex justify-between items-center">
                <span className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <MicrophoneIcon className="w-4 h-4" /> Script Editor
                </span>
                <span className="text-xs text-slate-500">{text.length} characters</span>
             </div>
            <textarea 
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full h-80 bg-transparent text-slate-200 p-4 outline-none resize-none font-mono text-sm leading-relaxed"
              placeholder="Enter your script here..."
            />
          </div>

          {/* Error Message */}
          {error && (
            <div className={`p-4 rounded-lg flex items-start gap-3 ${
                error.type === 'NETWORK_ERROR' ? 'bg-amber-900/20 border border-amber-500/30 text-amber-200' :
                error.type === 'INVALID_INPUT' || error.type === 'INVALID_REQUEST' ? 'bg-red-900/20 border border-red-500/30 text-red-200' :
                'bg-red-900/20 border border-red-500/30 text-red-200'
            }`}>
              <div className="mt-0.5">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                  </svg>
              </div>
              <div className="text-sm font-medium">
                  {error.message}
              </div>
            </div>
          )}
        </div>

        {/* Right Col: Settings & Playback */}
        <div className="space-y-6">
          
          {/* Control Panel */}
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 shadow-xl space-y-6">
            
            {/* Voice Selection */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                    <UserIcon className="w-4 h-4" /> Voice Persona
                </label>
              </div>
              
              {/* Gender Filter */}
              <div className="flex bg-slate-900 p-1 rounded-lg mb-3 border border-slate-700">
                {(['All', 'Male', 'Female'] as const).map((gender) => (
                    <button
                        key={gender}
                        onClick={() => handleGenderChange(gender)}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${
                            voiceGender === gender 
                            ? 'bg-indigo-600 text-white shadow-sm' 
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                        }`}
                    >
                        {gender}
                    </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto pr-1">
                {PERSONAS
                 .filter(p => voiceGender === 'All' || p.gender === voiceGender)
                 .map((persona) => (
                  <div
                    key={persona.id}
                    onClick={() => handlePersonaChange(persona)}
                    className={`relative group px-3 py-2.5 rounded-lg border transition-all duration-200 text-left cursor-pointer flex justify-between items-center ${
                      selectedPersonaId === persona.id
                        ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-900/20'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex flex-col">
                        <span className="text-sm font-semibold">{persona.name}</span>
                        <span className={`text-[10px] uppercase tracking-wide font-medium mt-0.5 ${
                             selectedPersonaId === persona.id ? 'text-indigo-200' : 'text-slate-500'
                        }`}>
                            {persona.description} • {persona.gender}
                        </span>
                    </div>
                    <button 
                        onClick={(e) => handleVoicePreview(persona, e)}
                        className={`p-1.5 rounded-full transition-all duration-200 ${
                            previewState?.personaId === persona.id && previewState?.status === 'playing'
                              ? 'bg-white text-indigo-600 shadow-md'
                              : 'hover:bg-white/20 text-current opacity-70 hover:opacity-100'
                        } ${previewState?.personaId === persona.id && previewState?.status === 'loading' ? 'animate-pulse cursor-wait' : ''}`}
                        title={previewState?.personaId === persona.id && previewState?.status === 'playing' ? "Stop Preview" : "Preview Voice"}
                    >
                        {previewState?.personaId === persona.id && previewState?.status === 'loading' ? (
                             <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                             </svg>
                        ) : previewState?.personaId === persona.id && previewState?.status === 'playing' ? (
                             <StopIcon className="w-5 h-5" />
                        ) : (
                             <PlayCircleIcon className="w-5 h-5" />
                        )}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <hr className="border-slate-700" />

            {/* Emotion / Style Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                <FaceSmileIcon className="w-4 h-4" /> Emotion & Style
              </label>
              <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                  {Object.keys(STYLE_PROMPTS).map((style) => (
                      <button
                        key={style}
                        onClick={() => applyStyle(style)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${
                            selectedStyle === style 
                            ? 'bg-indigo-500/20 border-indigo-500 text-indigo-300' 
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-600'
                        }`}
                      >
                          {style}
                      </button>
                  ))}
              </div>
            </div>

            <hr className="border-slate-700" />

            {/* Audio Adjustments */}
            <div>
               <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                 <AdjustmentsHorizontalIcon className="w-4 h-4" /> Audio Adjustments
               </label>
               
               {/* Speed Slider */}
               <div className="mb-4">
                 <div className="flex justify-between text-xs mb-1">
                   <span className="text-slate-300">Speed</span>
                   <span className="text-indigo-400 font-mono">{playbackSpeed.toFixed(1)}x</span>
                 </div>
                 <input 
                   type="range" 
                   min="0.5" 
                   max="2.0" 
                   step="0.1"
                   value={playbackSpeed}
                   onChange={(e) => setPlaybackSpeed(parseFloat(e.target.value))}
                   className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                 />
               </div>

               {/* Pitch Slider */}
               <div>
                 <div className="flex justify-between text-xs mb-1">
                   <span className="text-slate-300">Pitch</span>
                   <span className="text-indigo-400 font-mono">{pitchShift > 0 ? '+' : ''}{pitchShift} st</span>
                 </div>
                 <input 
                   type="range" 
                   min="-12" 
                   max="12" 
                   step="1"
                   value={pitchShift}
                   onChange={(e) => setPitchShift(parseInt(e.target.value))}
                   className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                 />
               </div>
            </div>

            <hr className="border-slate-700" />

            {/* Action Buttons */}
            <div className="flex flex-col gap-3">
               {!isPlaying ? (
                  <>
                    <button
                        onClick={handleGenerateAndPlay}
                        disabled={isLoading || !text}
                        className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed text-white rounded-xl font-bold text-lg shadow-lg shadow-indigo-900/40 transition-all active:scale-95 flex items-center justify-center gap-2"
                    >
                        {isLoading ? (
                            <>
                            <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Generating...
                            </>
                        ) : (
                            <>
                                <SparklesIcon className="w-5 h-5" /> Generate & Play
                            </>
                        )}
                    </button>
                    
                    <button
                        onClick={triggerUpload}
                        disabled={isLoading}
                        className="w-full py-3 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-xl font-semibold text-sm transition-all active:scale-95 flex items-center justify-center gap-2 border border-slate-600"
                    >
                        <ArrowUpTrayIcon className="w-4 h-4" /> Upload Voiceover
                    </button>
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileUpload} 
                        accept="audio/*" 
                        className="hidden" 
                    />
                  </>
               ) : (
                  <button
                    onClick={stopAudio}
                    className="w-full py-4 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold text-lg shadow-lg shadow-red-900/40 transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    <StopIcon className="w-6 h-6" /> Stop Playback
                  </button>
               )}
               {audioBlob && (
                  <button
                    onClick={handleDownload}
                    className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold text-sm transition-all active:scale-95 flex items-center justify-center gap-2 border border-slate-600 mt-1"
                  >
                    <ArrowDownTrayIcon className="w-4 h-4" /> Download Audio
                  </button>
               )}
            </div>
          </div>

          {/* Visualizer */}
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-4 shadow-xl">
             <div className="flex justify-between items-end mb-2">
                 <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Audio Output
                 </label>
                 {isPlaying && (
                     <div className="flex items-center gap-1">
                        <span className="block w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                        <span className="text-xs text-green-400 font-mono">LIVE</span>
                     </div>
                 )}
             </div>
             <WaveformVisualizer analyser={analyserNode} isPlaying={isPlaying} />
          </div>

        </div>
      </main>

      <footer className="border-t border-slate-800 py-6 mt-auto">
        <div className="max-w-5xl mx-auto px-6 text-center text-slate-500 text-sm">
           Generated with Gemini API. Design for Creative Purposes.
        </div>
      </footer>
    </div>
  );
};

export default App;