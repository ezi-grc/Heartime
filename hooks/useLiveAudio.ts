import { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { ConnectionStatus } from '../types';
import { decodeAudioData, float32ToBase64PCM, base64ToUint8Array } from '../utils/audioUtils';

// Constants for audio configuration
const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;
const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-09-2025';

export const useLiveAudio = () => {
  const [status, setStatus] = useState<ConnectionStatus>(ConnectionStatus.DISCONNECTED);
  const [volume, setVolume] = useState<number>(0); // 0 to 1, used for visualization
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // References to keep track of audio contexts and nodes
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  
  // State for playback scheduling
  const nextStartTimeRef = useRef<number>(0);
  const scheduledSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // The active session promise
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const sessionInstanceRef = useRef<any>(null); // To store the resolved session for cleanup

  // Volume analysis
  const analyzeVolume = (buffer: Float32Array) => {
    let sum = 0;
    for (let i = 0; i < buffer.length; i++) {
      sum += buffer[i] * buffer[i];
    }
    const rms = Math.sqrt(sum / buffer.length);
    // Smooth the volume change
    setVolume(prev => prev * 0.8 + rms * 2.0); // Boost factor 2.0
  };

  const disconnect = useCallback(async () => {
    console.log('Disconnecting...');
    setStatus(ConnectionStatus.DISCONNECTED);

    // Close session if exists
    if (sessionInstanceRef.current) {
        // There isn't a documented close() on the resolved session object in all versions, 
        // but often the connection closes when contexts are destroyed or via the client.
        // We'll rely on stopping the audio processing loop to effectively stop sending data.
        sessionInstanceRef.current = null;
    }
    sessionPromiseRef.current = null;

    // Stop microphone
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }

    // Disconnect and close input audio
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (inputSourceRef.current) {
      inputSourceRef.current.disconnect();
      inputSourceRef.current = null;
    }
    if (inputAudioContextRef.current) {
      await inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }

    // Stop all playing sources
    scheduledSourcesRef.current.forEach(source => {
      try {
        source.stop();
      } catch (e) {
        // ignore already stopped sources
      }
    });
    scheduledSourcesRef.current.clear();

    // Close output audio
    if (outputAudioContextRef.current) {
      await outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }

    nextStartTimeRef.current = 0;
    setVolume(0);
  }, []);

  const connect = useCallback(async () => {
    if (status === ConnectionStatus.CONNECTED || status === ConnectionStatus.CONNECTING) return;
    
    setStatus(ConnectionStatus.CONNECTING);
    setErrorMessage(null);

    try {
      const apiKey = process.env.API_KEY;
      if (!apiKey) {
        throw new Error("API Key not found in environment.");
      }

      // Initialize AI Client
      const ai = new GoogleGenAI({ apiKey });

      // Initialize Audio Contexts
      // Input (Microphone)
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: INPUT_SAMPLE_RATE,
      });
      
      // Output (Speaker)
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: OUTPUT_SAMPLE_RATE,
      });

      // Get Microphone Access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      // Setup Live API Connection
      const sessionPromise = ai.live.connect({
        model: MODEL_NAME,
        callbacks: {
          onopen: async () => {
            console.log("Session opened");
            setStatus(ConnectionStatus.CONNECTED);
            
            // Start capturing audio
            if (!inputAudioContextRef.current || !mediaStreamRef.current) return;
            
            inputSourceRef.current = inputAudioContextRef.current.createMediaStreamSource(mediaStreamRef.current);
            // Use ScriptProcessor for raw PCM access (bufferSize, inputChannels, outputChannels)
            processorRef.current = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            
            processorRef.current.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              
              // Analyze volume for visualizer
              analyzeVolume(inputData);

              // Create PCM blob
              const base64Data = float32ToBase64PCM(inputData);
              
              // Send to API
              sessionPromise.then(session => {
                session.sendRealtimeInput({
                  media: {
                    mimeType: 'audio/pcm;rate=16000',
                    data: base64Data
                  }
                });
              });
            };

            inputSourceRef.current.connect(processorRef.current);
            // Connect processor to destination to keep it alive (usually needed in Chrome)
            // But mute it so user doesn't hear themselves
            const muteNode = inputAudioContextRef.current.createGain();
            muteNode.gain.value = 0;
            processorRef.current.connect(muteNode);
            muteNode.connect(inputAudioContextRef.current.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (!outputAudioContextRef.current) return;

            // Handle Audio
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            
            if (base64Audio) {
              try {
                const uint8Array = base64ToUint8Array(base64Audio);
                const audioBuffer = await decodeAudioData(
                  uint8Array, 
                  outputAudioContextRef.current, 
                  OUTPUT_SAMPLE_RATE
                );

                // Schedule playback
                const currentTime = outputAudioContextRef.current.currentTime;
                // Ensure we don't schedule in the past
                if (nextStartTimeRef.current < currentTime) {
                  nextStartTimeRef.current = currentTime;
                }

                const source = outputAudioContextRef.current.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(outputAudioContextRef.current.destination);
                
                source.start(nextStartTimeRef.current);
                
                // Track source for cancellation
                scheduledSourcesRef.current.add(source);
                source.onended = () => {
                  scheduledSourcesRef.current.delete(source);
                };

                // Advance time
                nextStartTimeRef.current += audioBuffer.duration;
                
                // Simple visualization hack: while model speaks, pulse output
                // Since we don't have real-time analysis of the output stream easily without an analyzer node
                // we can just set a fake volume level during the duration of the clip.
                // For a more accurate visualizer, we'd connect an AnalyzerNode.
                // Let's implement an AnalyzerNode for output.
                
              } catch (err) {
                console.error("Error decoding audio", err);
              }
            }
            
            // Handle Interruption
            if (message.serverContent?.interrupted) {
              console.log("Interrupted");
              // Stop all currently scheduled audio
              scheduledSourcesRef.current.forEach(src => {
                try { src.stop(); } catch(e){}
              });
              scheduledSourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
          },
          onclose: () => {
            console.log("Session closed");
            setStatus(ConnectionStatus.DISCONNECTED);
          },
          onerror: (err) => {
            console.error("Session error", err);
            setErrorMessage("Connection error occurred.");
            disconnect();
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
          },
          systemInstruction: "You are a helpful, empathetic, and concise AI assistant. You are represented as a beating heart on a screen. Be brief.",
        }
      });

      sessionPromiseRef.current = sessionPromise;
      sessionInstanceRef.current = await sessionPromise;
      
    } catch (e: any) {
      console.error(e);
      setErrorMessage(e.message || "Failed to connect.");
      setStatus(ConnectionStatus.DISCONNECTED);
    }
  }, [status, disconnect]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    connect,
    disconnect,
    status,
    volume,
    errorMessage
  };
};
