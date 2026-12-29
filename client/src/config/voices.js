/** A short list of bulbul:v3 voices offered in the pickers (any of the 37 works). */
export const VOICE_OPTIONS = [
  { value: '', label: 'Auto (best voice for the language)' },
  { value: 'priya', label: 'Priya — female' },
  { value: 'neha', label: 'Neha — female' },
  { value: 'ishita', label: 'Ishita — female' },
  { value: 'kavya', label: 'Kavya — female' },
  { value: 'shubh', label: 'Shubh — male' },
  { value: 'rahul', label: 'Rahul — male' },
  { value: 'aditya', label: 'Aditya — male' },
];

export const VOICE_CHOICES = VOICE_OPTIONS.filter((v) => v.value);
