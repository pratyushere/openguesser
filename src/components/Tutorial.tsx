'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { X, ArrowRight, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TutorialStep {
  title: string;
  description: string;
  target?: string; // CSS selector for element to highlight
  position?: 'top' | 'bottom' | 'left' | 'right' | 'center';
}

interface TutorialProps {
  id: string; // Unique identifier for this tutorial
  steps: TutorialStep[];
  onComplete?: () => void;
}

export function Tutorial({ id, steps, onComplete }: TutorialProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [targetElement, setTargetElement] = useState<HTMLElement | null>(null);

  useEffect(() => {
    // Check if user has already seen this tutorial
    const hasSeenTutorial = localStorage.getItem(`tutorial_${id}_completed`);
    if (!hasSeenTutorial) {
      setIsVisible(true);
    }
  }, [id]);

  useEffect(() => {
    if (!isVisible || !steps[currentStep]?.target) {
      setTargetElement(null);
      return;
    }

    // Find and highlight target element
    const element = document.querySelector(steps[currentStep].target!) as HTMLElement;
    setTargetElement(element);

    if (element) {
      // Scroll element into view
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [currentStep, isVisible, steps]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSkip = () => {
    handleComplete();
  };

  const handleComplete = () => {
    localStorage.setItem(`tutorial_${id}_completed`, 'true');
    setIsVisible(false);
    onComplete?.();
  };

  if (!isVisible) {
    return null;
  }

  const step = steps[currentStep];
  const progress = ((currentStep + 1) / steps.length) * 100;

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm" />

      {/* Highlight target element */}
      {targetElement && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            top: targetElement.offsetTop - 8,
            left: targetElement.offsetLeft - 8,
            width: targetElement.offsetWidth + 16,
            height: targetElement.offsetHeight + 16,
            border: '3px solid hsl(var(--primary))',
            borderRadius: '8px',
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.6)',
          }}
        />
      )}

      {/* Tutorial Card */}
      <div
        className={cn(
          'fixed z-50 bg-card border border-border rounded-lg shadow-2xl p-6 w-full max-w-md',
          // Position based on step
          !step.target && 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
          step.position === 'center' && 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
          step.position === 'top' && 'top-20 left-1/2 -translate-x-1/2',
          step.position === 'bottom' && 'bottom-20 left-1/2 -translate-x-1/2',
          step.position === 'left' && 'top-1/2 left-20 -translate-y-1/2',
          step.position === 'right' && 'top-1/2 right-20 -translate-y-1/2'
        )}
      >
        {/* Header */}
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 className="text-xl font-bold text-foreground mb-1">{step.title}</h3>
            <p className="text-sm text-muted-foreground">
              Step {currentStep + 1} of {steps.length}
            </p>
          </div>
          <Button
            onClick={handleSkip}
            variant="ghost"
            size="icon"
            className="h-8 w-8"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Content */}
        <p className="text-muted-foreground mb-6">{step.description}</p>

        {/* Progress bar */}
        <div className="w-full h-2 bg-muted rounded-full mb-6 overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Navigation */}
        <div className="flex justify-between items-center">
          <Button
            onClick={handlePrevious}
            variant="outline"
            disabled={currentStep === 0}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Previous
          </Button>

          <Button onClick={handleSkip} variant="ghost" size="sm">
            Skip Tutorial
          </Button>

          <Button onClick={handleNext}>
            {currentStep < steps.length - 1 ? (
              <>
                Next
                <ArrowRight className="h-4 w-4 ml-2" />
              </>
            ) : (
              'Finish'
            )}
          </Button>
        </div>
      </div>
    </>
  );
}

/**
 * Game Tutorial Steps
 */
export const GAME_TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: 'Welcome to OpenGuessr!',
    description:
      "You'll see a street-view panorama from somewhere in the world. Your goal is to guess where you are!",
    position: 'center',
  },
  {
    title: 'Look Around',
    description:
      'Click and drag to look around the panorama. Look for clues like signs, landmarks, language, architecture, and vegetation.',
    position: 'center',
  },
  {
    title: 'Make Your Guess',
    description:
      'Click anywhere on the map to place your guess. The closer you are to the actual location, the more points you earn!',
    position: 'center',
  },
  {
    title: 'Submit Your Guess',
    description:
      'When you are ready, click the "Make Guess" button or press Space to submit. You can also use M to toggle the map size.',
    position: 'center',
  },
  {
    title: 'Have Fun!',
    description:
      "You'll play 5 rounds per game. Try to maximize your score and climb the leaderboards. Good luck!",
    position: 'center',
  },
];

/**
 * Multiplayer Tutorial Steps
 */
export const MULTIPLAYER_TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: 'Welcome to Multiplayer!',
    description:
      "In multiplayer mode, you'll compete with other players in real-time. Everyone gets the same locations!",
    position: 'center',
  },
  {
    title: 'Wait for All Players',
    description:
      'Once everyone has made their guess or time runs out, the round ends and all guesses are revealed.',
    position: 'center',
  },
  {
    title: 'Live Leaderboard',
    description:
      'Watch the leaderboard update in real-time as rounds progress. Can you reach the top?',
    position: 'center',
  },
];
