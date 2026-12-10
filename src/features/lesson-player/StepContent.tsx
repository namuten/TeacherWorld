import type { LessonStep } from '@/contracts';
import { AssembleInstruction, ExperimentInstruction } from './steps/AssembleStepPanel';
import { ExplainStepView } from './steps/ExplainStepView';
import { IntroStepView } from './steps/IntroStepView';
import { ObserveStepView } from './steps/ObserveStepView';
import { QuizStepView } from './steps/QuizStepView';
import { WrapUpStepView } from './steps/WrapUpStepView';

/** Main-stage renderer for the non-3D step kinds. */
export function StepContent({ step }: { step: LessonStep }) {
  switch (step.kind) {
    case 'intro':
      return <IntroStepView step={step} />;
    case 'observe':
      return <ObserveStepView step={step} />;
    case 'explain':
      return <ExplainStepView step={step} />;
    case 'quiz':
      return <QuizStepView step={step} />;
    case 'wrapUp':
      return <WrapUpStepView step={step} />;
    case 'assemble':
    case 'experiment':
      return null;
  }
}

/** Instruction text for 3D steps (side panel / presentation caption). */
export function StepInstruction({ step }: { step: LessonStep }) {
  if (step.kind === 'assemble') return <AssembleInstruction step={step} />;
  if (step.kind === 'experiment') return <ExperimentInstruction step={step} />;
  return null;
}
