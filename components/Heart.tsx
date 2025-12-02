import React from 'react';
import { TimerStatus } from '../types';

interface HeartProps {
  status: TimerStatus;
  timeLeft: number;
  timeDisplay: string;
  onClick: () => void;
}

const Heart: React.FC<HeartProps> = ({ status, timeLeft, timeDisplay, onClick }) => {
  
  // Animation classes
  let containerAnimation = '';
  let glowAnimation = '';
  
  // Enhanced glow settings with stronger drop-shadows
  let glowColor = 'drop-shadow-[0_0_20px_rgba(239,68,68,0.6)]'; 
  
  // State for split animation
  const isBroken = status === TimerStatus.FINISHED;
  
  // Dynamic Beat Speed
  // Standard: 1 beat per second (syncs with timer tick)
  // Panic Mode (<= 60s): 2 beats per second
  const isPanicMode = status === TimerStatus.RUNNING && timeLeft <= 60;
  const animationDuration = isPanicMode ? '0.5s' : '1s';
  
  // Check if we are displaying hours (Length > 5, e.g. "01:00:00" vs "59:59")
  const isLongFormat = timeDisplay.length > 5;

  switch (status) {
    case TimerStatus.IDLE:
    case TimerStatus.PAUSED:
      // Slow breathing
      containerAnimation = 'animate-resting-heart';
      glowAnimation = 'animate-resting-glow';
      // Softer, but visible glow
      glowColor = 'drop-shadow-[0_0_25px_rgba(239,68,68,0.6)]';
      break;
    case TimerStatus.RUNNING:
      // Active beating
      containerAnimation = 'animate-active-heart';
      glowAnimation = 'animate-active-glow';
      // Intense, pulsing glow
      glowColor = 'drop-shadow-[0_0_50px_rgba(239,68,68,0.9)]';
      break;
    case TimerStatus.FINISHED:
      // Pop scale effect
      containerAnimation = 'animate-pop-once';
      glowAnimation = '';
      glowColor = 'drop-shadow-[0_0_0px_rgba(0,0,0,0)]'; // Remove glow when broken
      break;
  }

  // Paths for a split heart (jagged line in middle)
  const leftHalfPath = "M12 21.35 L11 17 L13.5 13 L10.5 9 L12 5 C10.91 3.81 9.24 3 7.5 3 C4.42 3 2 5.42 2 8.5 C2 12.28 5.4 15.36 12 21.35Z";
  const rightHalfPath = "M12 21.35 L11 17 L13.5 13 L10.5 9 L12 5 C13.09 3.81 14.76 3 16.5 3 C19.58 3 22 5.42 22 8.5 C22 12.28 18.6 15.36 12 21.35Z";

  return (
    <div className="relative group cursor-pointer flex justify-center items-center select-none" onClick={(e) => { e.stopPropagation(); onClick(); }}>
       <style>{`
        @keyframes resting-heart {
          0% { transform: scale(1); }
          50% { transform: scale(1.05); }
          100% { transform: scale(1); }
        }
        @keyframes resting-glow {
          0% { opacity: 0.2; transform: scale(1); }
          50% { opacity: 0.3; transform: scale(1.1); }
          100% { opacity: 0.2; transform: scale(1); }
        }
        /* Synced Beat Animations */
        @keyframes active-heart {
          0% { transform: scale(1); }
          15% { transform: scale(1.15); }
          30% { transform: scale(1); }
          45% { transform: scale(1.15); }
          60% { transform: scale(1); }
          100% { transform: scale(1); }
        }
        @keyframes active-glow {
          0% { opacity: 0.4; transform: scale(1); }
          15% { opacity: 0.8; transform: scale(1.3); } /* Pulse brighter and larger */
          30% { opacity: 0.4; transform: scale(1); }
          45% { opacity: 0.8; transform: scale(1.3); }
          60% { opacity: 0.4; transform: scale(1); }
          100% { opacity: 0.4; transform: scale(1); }
        }
        @keyframes pop-once {
          0% { transform: scale(1); }
          50% { transform: scale(1.4); }
          100% { transform: scale(1); }
        }
        .animate-resting-heart {
          animation: resting-heart 3s infinite ease-in-out;
        }
        .animate-resting-glow {
          animation: resting-glow 3s infinite ease-in-out;
        }
        .animate-active-heart {
          animation-name: active-heart;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
        .animate-active-glow {
          animation-name: active-glow;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
        .animate-pop-once {
           animation: pop-once 0.3s ease-out forwards;
        }
      `}</style>

      {/* Ripple effect when finished (Explosion) */}
      {status === TimerStatus.FINISHED && (
         <div className="absolute inset-0 bg-white rounded-full animate-ping blur-xl opacity-50" style={{ animationDuration: '0.5s' }}></div>
      )}

      {/* Container for the SVG and Glow */}
      <div 
        className={`relative ${containerAnimation} transition-all duration-300`}
        style={status === TimerStatus.RUNNING ? { animationDuration } : undefined}
      >
        
        {/* Synced Glow Layer */}
        <div 
           className={`absolute inset-0 bg-red-500 rounded-full blur-[40px] pointer-events-none transition-all duration-300 ${glowAnimation}
             ${status === TimerStatus.FINISHED ? 'opacity-0' : ''}
           `} 
           style={status === TimerStatus.RUNNING ? { animationDuration } : undefined}
        />

        <svg
          viewBox="0 0 24 24"
          // Responsive size: w-56 (14rem) for mobile, w-80 (20rem) for desktop
          className={`relative z-10 w-56 h-56 md:w-80 md:h-80 transition-all duration-300 ease-out ${glowColor}`}
          fill="currentColor"
          style={{ fill: isBroken ? '#999' : '#ef4444' }} // Grey out when broken
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Left Half */}
          <path 
            d={leftHalfPath} 
            className="transition-transform duration-1000 ease-bounce"
            style={{ 
              transformOrigin: 'center bottom',
              transform: isBroken ? 'translate(-10px, 10px) rotate(-15deg)' : 'translate(0,0) rotate(0)'
            }}
          />
          {/* Right Half */}
          <path 
            d={rightHalfPath}
            className="transition-transform duration-1000 ease-bounce"
            style={{ 
              transformOrigin: 'center bottom',
              transform: isBroken ? 'translate(10px, 10px) rotate(15deg)' : 'translate(0,0) rotate(0)'
            }}
          />
        </svg>

        {/* Timer Text inside Heart */}
        <div className={`absolute z-20 inset-0 flex items-center justify-center pointer-events-none pt-4 transition-opacity duration-500 ${isBroken ? 'opacity-0' : 'opacity-100'}`}>
           <span className={`${isLongFormat ? 'text-2xl md:text-4xl' : 'text-3xl md:text-5xl'} font-bold text-white/95 drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)] font-mono tracking-wider transition-all duration-300`}>
             {timeDisplay}
           </span>
        </div>
      </div>
      
      {/* Label */}
      <div className="absolute top-[100%] left-0 right-0 text-center mt-4 transition-opacity duration-500">
        <p className={`text-xs md:text-sm tracking-widest uppercase font-light ${status === TimerStatus.FINISHED ? 'text-white font-bold animate-pulse' : 'text-white/60'}`}>
          {status === TimerStatus.IDLE && "Tap to Start"}
          {status === TimerStatus.RUNNING && "Tap to Pause"}
          {status === TimerStatus.PAUSED && "Tap to Resume"}
          {status === TimerStatus.FINISHED && "BROKEN"}
        </p>
      </div>
    </div>
  );
};

export default Heart;