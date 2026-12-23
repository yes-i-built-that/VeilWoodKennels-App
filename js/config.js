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
