/** Built-in word list for Word Imposter. Each category has easy, well-known words so hints stay fun. */

export interface WordCategory {
  id: string;
  name: string;
  icon: string;
  words: string[];
}

export const WORD_CATEGORIES: WordCategory[] = [
  {
    id: "food",
    name: "Food",
    icon: "🍕",
    words: [
      "Pizza", "Burger", "Sushi", "Pancake", "Ice Cream", "Spaghetti", "Taco", "Fried Rice", "Popcorn", "Chocolate",
      "Sandwich", "Noodles", "Curry", "Donut", "Salad", "Cheese", "Soup", "Biryani", "Hot Dog", "Omelette",
    ],
  },
  {
    id: "animals",
    name: "Animals",
    icon: "🐘",
    words: [
      "Elephant", "Penguin", "Giraffe", "Kangaroo", "Dolphin", "Lion", "Monkey", "Owl", "Crocodile", "Panda",
      "Shark", "Camel", "Peacock", "Snake", "Rabbit", "Zebra", "Octopus", "Bat", "Turtle", "Parrot",
    ],
  },
  {
    id: "places",
    name: "Places",
    icon: "🏖️",
    words: [
      "Beach", "Hospital", "Airport", "School", "Library", "Cinema", "Zoo", "Museum", "Supermarket", "Gym",
      "Restaurant", "Train Station", "Bank", "Stadium", "Church", "Farm", "Desert", "Jungle", "Mall", "Space Station",
    ],
  },
  {
    id: "jobs",
    name: "Jobs",
    icon: "👩‍🚒",
    words: [
      "Doctor", "Teacher", "Pilot", "Chef", "Firefighter", "Police Officer", "Farmer", "Dentist", "Astronaut", "Barber",
      "Lawyer", "Photographer", "Mechanic", "Nurse", "Waiter", "Magician", "Plumber", "Programmer", "Singer", "Soldier",
    ],
  },
  {
    id: "sports",
    name: "Sports",
    icon: "⚽",
    words: [
      "Football", "Cricket", "Basketball", "Tennis", "Swimming", "Boxing", "Volleyball", "Badminton", "Golf", "Chess",
      "Cycling", "Rugby", "Skiing", "Surfing", "Wrestling", "Baseball", "Table Tennis", "Karate", "Hockey", "Archery",
    ],
  },
  {
    id: "objects",
    name: "Household items",
    icon: "🛋️",
    words: [
      "Umbrella", "Toothbrush", "Mirror", "Pillow", "Refrigerator", "Clock", "Candle", "Scissors", "Ladder", "Blanket",
      "Television", "Microwave", "Broom", "Key", "Fan", "Remote Control", "Towel", "Lamp", "Washing Machine", "Spoon",
    ],
  },
  {
    id: "transport",
    name: "Transport",
    icon: "🚀",
    words: [
      "Bicycle", "Helicopter", "Submarine", "Train", "Bus", "Motorbike", "Ship", "Rocket", "Tuk-tuk", "Taxi",
      "Hot Air Balloon", "Skateboard", "Tractor", "Ambulance", "Airplane", "Canoe", "Scooter", "Truck", "Cable Car", "Horse Cart",
    ],
  },
  {
    id: "nature",
    name: "Nature",
    icon: "🌋",
    words: [
      "Volcano", "Rainbow", "Waterfall", "Island", "Thunder", "Snow", "Mountain", "River", "Moon", "Tornado",
      "Earthquake", "Forest", "Cave", "Sunset", "Ocean", "Cloud", "Lightning", "Glacier", "Desert", "Star",
    ],
  },
  {
    id: "body",
    name: "Body parts",
    icon: "🦶",
    words: [
      "Elbow", "Nose", "Knee", "Tongue", "Eyebrow", "Thumb", "Shoulder", "Ear", "Heart", "Tooth",
      "Ankle", "Brain", "Finger", "Hair", "Stomach", "Neck", "Lips", "Chin", "Toe", "Skin",
    ],
  },
  {
    id: "clothes",
    name: "Clothes",
    icon: "👕",
    words: [
      "T-shirt", "Jeans", "Sunglasses", "Raincoat", "Socks", "Necktie", "Pajamas", "Scarf", "Gloves", "Hat",
      "Sneakers", "Sweater", "Shorts", "Belt", "Dress", "Uniform", "Sandals", "Hoodie", "Swimsuit", "Watch",
    ],
  },
  {
    id: "school",
    name: "School & office",
    icon: "✏️",
    words: [
      "Pencil", "Eraser", "Backpack", "Whiteboard", "Calculator", "Notebook", "Stapler", "Globe", "Ruler", "Exam",
      "Homework", "Printer", "Laptop", "Glue", "Timetable", "Classroom", "Projector", "Marker", "Dictionary", "Desk",
    ],
  },
  {
    id: "fun",
    name: "Hobbies & fun",
    icon: "🎉",
    words: [
      "Birthday Party", "Camping", "Video Games", "Painting", "Dancing", "Fishing", "Karaoke", "Gardening", "Magic Trick", "Picnic",
      "Board Game", "Photography", "Cooking", "Reading", "Kite Flying", "Fireworks", "Wedding", "Road Trip", "Puzzle", "Concert",
    ],
  },
];
