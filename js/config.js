/* Words, dropdown choices and form fields. This is the file to edit to change them. */
var VWK = globalThis.VWK = {};

VWK.categories = {
  SSD: { short: 'SSD', long: 'Stuffed Service Dog' },
  DSSA: { short: 'DSSA', long: 'Disability Support Stuffed Animal' },
  ESSA: { short: 'ESSA', long: 'Emotional Support Stuffed Animal' }
};

VWK.statuses = ['Prospect', 'In training', 'Working', 'On a break', 'Retired', 'Companion'];
VWK.sexes = ['Male', 'Female'];
VWK.sizes = ['Small', 'Medium', 'Large', 'Giant'];
VWK.coats = ['Short', 'Medium', 'Long', 'Double coat', 'Curly', 'Wire', 'Hairless'];

VWK.MIXED = 'Mixed breed';
VWK.CUSTOM = 'Custom breed';
VWK.breeds = ['Afghan Hound', 'Airedale Terrier', 'Akita', 'Alaskan Malamute', 'American Pit Bull Terrier',
  'American Staffordshire Terrier', 'Australian Cattle Dog', 'Australian Shepherd', 'Basset Hound', 'Beagle',
  'Belgian Malinois', 'Belgian Tervuren', 'Bernese Mountain Dog', 'Bichon Frise', 'Bloodhound', 'Border Collie',
  'Boston Terrier', 'Boxer', 'Bull Terrier', 'Bulldog', 'Cane Corso', 'Cavalier King Charles Spaniel', 'Chihuahua',
  'Chow Chow', 'Cocker Spaniel', 'Collie (Rough)', 'Collie (Smooth)', 'Corgi (Cardigan Welsh)',
  'Corgi (Pembroke Welsh)', 'Dachshund', 'Dalmatian', 'Doberman Pinscher', 'English Springer Spaniel',
  'French Bulldog', 'German Shepherd Dog', 'German Shorthaired Pointer', 'Golden Retriever', 'Great Dane',
  'Great Pyrenees', 'Greyhound', 'Havanese', 'Irish Setter', 'Jack Russell Terrier', 'Labrador Retriever',
  'Maltese', 'Mastiff', 'Miniature American Shepherd', 'Newfoundland', 'Papillon', 'Pomeranian',
  'Poodle (Miniature)', 'Poodle (Standard)', 'Poodle (Toy)', 'Pug', 'Rottweiler', 'Saint Bernard', 'Samoyed',
  'Schnauzer (Giant)', 'Schnauzer (Miniature)', 'Schnauzer (Standard)', 'Shetland Sheepdog', 'Shiba Inu',
  'Shih Tzu', 'Siberian Husky', 'Staffordshire Bull Terrier', 'Vizsla', 'Weimaraner', 'Whippet', 'Yorkshire Terrier'];

/* Only the call name is required. type: text, area, date, select, breed, category */
VWK.sections = [
  { title: 'Basics', open: true, fields: [
    { key: 'name', label: 'Call name', type: 'text', required: true },
    { key: 'breed', label: 'Breed', type: 'breed' },
    { key: 'breedDetail', label: 'Breed details', type: 'text' },
    { key: 'status', label: 'Status', type: 'select', options: VWK.statuses }
  ] },
  { title: 'More about them', fields: [
    { key: 'fullName', label: 'Show name', type: 'text' },
    { key: 'sex', label: 'Sex', type: 'select', options: VWK.sexes },
    { key: 'birthday', label: 'Date of birth', type: 'date' },
    { key: 'gotchaDay', label: 'Gotcha day', type: 'date' }
  ] },
  { title: 'Work', fields: [
    { key: 'category', label: 'Category', type: 'category' },
    { key: 'handler', label: 'Handler', type: 'text' },
    { key: 'role', label: 'Role or job', type: 'text' },
    { key: 'startDate', label: 'Started training', type: 'date' }
  ] },
  { title: 'Appearance', fields: [
    { key: 'color', label: 'Coat color', type: 'text' },
    { key: 'markings', label: 'Markings', type: 'text' },
    { key: 'coat', label: 'Coat type', type: 'select', options: VWK.coats },
    { key: 'size', label: 'Size', type: 'select', options: VWK.sizes }
  ] },
  { title: 'Personality and notes', fields: [
    { key: 'temperament', label: 'Temperament', type: 'area' },
    { key: 'likes', label: 'Likes', type: 'area' },
    { key: 'dislikes', label: 'Dislikes', type: 'area' },
    { key: 'notes', label: 'Notes', type: 'area' }
  ] }
];
VWK.fields = VWK.sections.flatMap(s => s.fields);

/* ---------- Training logs ---------- */
VWK.stages = ['Introduced', 'Learning', 'Proofing', 'Reliable', 'Maintenance'];
/* Suggestions while typing a skill. Anything else can be typed too. */
VWK.skillIdeas = ['Sit', 'Down', 'Stand', 'Stay', 'Heel', 'Loose leash walking', 'Recall', 'Focus', 'Leave it', 'Drop it',
  'Place', 'Settle', 'Under', 'Wait at doors', 'Ignoring distractions', 'Deep pressure therapy', 'Grounding',
  'Tactile stimulation', 'Interrupting behaviors', 'Alerting', 'Retrieve', 'Block', 'Cover', 'Guide to exit'];

/* Skills, photos and custom fields have their own parts of the form. */
VWK.sessionSections = [
  { title: 'Session', open: true, fields: [
    { key: 'dogId', label: 'Dog', type: 'dog', required: true },
    { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'focus', label: 'Session focus', type: 'text' },
    { key: 'sessionType', label: 'Session type', type: 'select', options: ['Basic obedience', 'Task training', 'Public access', 'Socialization', 'Handling and grooming', 'Group class', 'Evaluation', 'Fun and enrichment'] }
  ] },
  { title: 'How it went', open: true, fields: [
    { key: 'result', label: 'Session rating', type: 'select', options: ['Excellent', 'Good', 'Mixed', 'Needs more practice'] },
    { key: 'mood', label: "Dog's mood", type: 'select', options: ['Focused', 'Happy', 'Calm', 'Excitable', 'Distracted', 'Tired', 'Stubborn', 'Nervous'] },
    { key: 'distraction', label: 'Distraction level', type: 'select', options: ['None', 'Low', 'Medium', 'High'] },
    { key: 'notes', label: 'Notes', type: 'area' }
  ] },
  /* tags: tap to choose several, or type others. Typed ones are offered again next time. */
  { title: 'Gear and tools', fields: [
    { key: 'gear', label: 'Gear used', type: 'tags', kind: 'Gear', options: ['Vest', 'Harness', 'Flat collar', 'Martingale collar', 'Head halter', 'Standard leash', 'Hands-free leash', 'Long line', 'Patches', 'Boots', 'Bandana'] },
    { key: 'tools', label: 'Training tools used', type: 'tags', kind: 'Training tool', options: ['Treats', 'Treat pouch', 'Clicker', 'Marker word', 'Whistle', 'Tug', 'Ball', 'Target stick', 'Place mat', 'Platform', 'Cones'] }
  ] },
  { title: 'More details', fields: [
    { key: 'time', label: 'Start time', type: 'time' },
    { key: 'minutes', label: 'Length in minutes', type: 'number' },
    { key: 'location', label: 'Location', type: 'text' },
    { key: 'handler', label: 'Handler', type: 'text' },
    { key: 'wentWell', label: 'What went well', type: 'area' },
    { key: 'nextTime', label: 'Work on next time', type: 'area' }
  ] }
];
VWK.sessionFields = VWK.sessionSections.flatMap(s => s.fields);

/* ---------- Gear and training tools ---------- */
VWK.gearKinds = ['Gear', 'Training tool'];
/* Suggestions for the Type box, taken from the session lists above. */
VWK.gearTypes = Object.fromEntries(VWK.sessionFields.filter(f => f.type === 'tags').map(f => [f.kind, f.options]));
VWK.gearFields = [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'kind', label: 'Kind', type: 'choice', options: VWK.gearKinds },
  { key: 'type', label: 'Type', type: 'text' },
  { key: 'dogId', label: 'Used by', type: 'owner' },
  { key: 'color', label: 'Color', type: 'text' },
  { key: 'size', label: 'Size', type: 'text' },
  { key: 'condition', label: 'Condition', type: 'select', options: ['New', 'Good', 'Worn', 'Needs repair', 'Retired'] },
  { key: 'acquired', label: 'Date acquired', type: 'date' },
  { key: 'notes', label: 'Notes', type: 'area' }
];
