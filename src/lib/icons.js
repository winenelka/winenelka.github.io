import {
  Droplets, Zap, Wind, Hammer, Umbrella, Paintbrush, Ruler, Wrench, Square,
  KeyRound, Car, WashingMachine, Smartphone, Sparkles, Truck, Sprout, Waves,
  Scissors, Shirt, ChefHat, Camera, GraduationCap, HeartPulse, Briefcase, Leaf,
} from 'lucide-react';

/** Maps the `icon` column in public.categories to a component. */
const MAP = {
  droplets: Droplets,
  zap: Zap,
  wind: Wind,
  hammer: Hammer,
  umbrella: Umbrella,
  paintbrush: Paintbrush,
  ruler: Ruler,
  wrench: Wrench,
  square: Square,
  key: KeyRound,
  car: Car,
  'washing-machine': WashingMachine,
  smartphone: Smartphone,
  sparkles: Sparkles,
  truck: Truck,
  sprout: Sprout,
  waves: Waves,
  scissors: Scissors,
  shirt: Shirt,
  'chef-hat': ChefHat,
  camera: Camera,
  'graduation-cap': GraduationCap,
  'heart-pulse': HeartPulse,
  briefcase: Briefcase,
  leaf: Leaf,
};

export function categoryIcon(name) {
  return MAP[name] ?? Briefcase;
}
