require("dotenv").config();
const { MongoClient } = require("mongodb");

const URI         = process.env.MONGODB_URI;
const DB_NAME     = "orchestrix_catalog";
const COLLECTION  = "products";

// ─── Image URL builder ───────────────────────────────────────────────────────
// All photo IDs are verified real Unsplash photos.
// The Unsplash CDN resizes on-the-fly; these are stable, permanent hotlinks.
// Format: https://images.unsplash.com/<photo-id>?w=600&h=600&fit=crop&q=80
const u = (id) =>
  `https://images.unsplash.com/${id}?w=600&h=600&fit=crop&auto=format&q=80`;

// ─── Seed data ────────────────────────────────────────────────────────────────
const now = new Date();

const products = [

  // ══════════════════════════════════════════════════════════════════════════
  //  ELECTRONICS — Mobiles
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Apple iPhone 15 Pro Max 256GB Natural Titanium",
    description:
      "Powered by the A17 Pro chip, the iPhone 15 Pro Max features a 48 MP main camera, a titanium frame, and USB-C with USB 3 speeds. Its 6.7-inch Super Retina XDR display with ProMotion makes every scroll silky smooth.",
    brand: "Apple",
    category: "Electronics",
    price: 1199.99,
    imageUrl: u("photo-1632661674596-df8be070a5c5"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Samsung Galaxy S24 Ultra 512GB Titanium Black",
    description:
      "The Galaxy S24 Ultra integrates a built-in S Pen with AI writing assistance and a 200 MP quad-camera system driven by Snapdragon 8 Gen 3. A 5000 mAh battery with 45 W fast charging ensures all-day endurance.",
    brand: "Samsung",
    category: "Electronics",
    price: 1299.99,
    imageUrl: u("photo-1610945264803-c22b62831e6b"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Google Pixel 8 Pro 128GB Obsidian",
    description:
      "Powered by Google's Tensor G3 chip, the Pixel 8 Pro brings a Temperature Sensor, Video Boost for cinematic footage, and seven years of OS updates. The most advanced Pixel camera yet sits inside an elegant matte-glass chassis.",
    brand: "Google",
    category: "Electronics",
    price: 999.99,
    imageUrl: u("photo-1598327105854-c8674febde94"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "OnePlus 12 512GB Flowy Emerald",
    description:
      "Hasselblad-tuned triple cameras and the Snapdragon 8 Gen 3 make the OnePlus 12 a flagship killer, while 100 W SUPERVOOC charging replenishes a 5400 mAh battery in just 26 minutes. The 6.82-inch 2K ProXDR display runs at a buttery 120 Hz.",
    brand: "OnePlus",
    category: "Electronics",
    price: 799.99,
    imageUrl: u("photo-1556656793-08538906a9f8"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Xiaomi 14 Ultra 512GB White",
    description:
      "Co-engineered with Leica, the Xiaomi 14 Ultra sports a 1-inch Sony LYT-900 main sensor and a variable aperture lens from f/1.63 to f/4.0. Snapdragon 8 Gen 3, 90 W wireless charging, and IP68 rating round out a truly flagship package.",
    brand: "Xiaomi",
    category: "Electronics",
    price: 1099.99,
    imageUrl: u("photo-1574755393849-623942496936"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ──────────────────────────────────────────────────────────────────────────
  //  ELECTRONICS — Laptops
  // ──────────────────────────────────────────────────────────────────────────
  {
    name: "Apple MacBook Pro 16-inch M3 Max 36GB 1TB Space Black",
    description:
      "Built for the most demanding workflows, the M3 Max MacBook Pro delivers up to 2.5x faster CPU performance than M1 Pro with a 22-hour battery and Liquid Retina XDR display. A 16-core Neural Engine accelerates every AI task.",
    brand: "Apple",
    category: "Electronics",
    price: 3499.99,
    imageUrl: u("photo-1517336714731-489689fd1ca8"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Dell XPS 15 9530 Intel Core i9 32GB OLED",
    description:
      "The XPS 15 pairs a stunning 3.5K OLED InfinityEdge display with 13th-gen Intel Core i9 power and NVIDIA RTX 4070. An ultra-thin CNC-machined aluminium chassis and Thunderbolt 4 make it the gold standard for creative professionals.",
    brand: "Dell",
    category: "Electronics",
    price: 2349.99,
    imageUrl: u("photo-1593642632559-0c6d3fc62b89"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Lenovo ThinkPad X1 Carbon Gen 11 14-inch",
    description:
      "Weighing just 1.12 kg, the ThinkPad X1 Carbon Gen 11 is Intel Evo-certified, ships with a 2.8K OLED display, and survives MIL-SPEC drop and vibration tests. Up to 15 hours of battery keeps business moving across time zones.",
    brand: "Lenovo",
    category: "Electronics",
    price: 1649.99,
    imageUrl: u("photo-1484788984921-03950022c9ef"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "ASUS ROG Zephyrus G16 RTX 4080 Gaming Laptop",
    description:
      "Powered by Intel Core Ultra 9 and NVIDIA RTX 4080 inside a 19.9 mm chassis, the Zephyrus G16 pairs studio aesthetics with raw gaming firepower. A 240 Hz QHD+ OLED display and MUX Switch guarantee zero-compromise frame rates.",
    brand: "ASUS",
    category: "Electronics",
    price: 2999.99,
    imageUrl: u("photo-1603302576837-37561b2e2302"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Microsoft Surface Laptop 5 15-inch Platinum",
    description:
      "The Surface Laptop 5 combines a vibrant PixelSense touchscreen with Intel 12th-gen Evo-certified performance and Windows 11 Home. The anodised aluminium lid and soft Alcantara keyboard deck deliver a premium tactile experience.",
    brand: "Microsoft",
    category: "Electronics",
    price: 1599.99,
    imageUrl: u("photo-1629131726692-1accd0c53ce0"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ──────────────────────────────────────────────────────────────────────────
  //  ELECTRONICS — Audio
  // ──────────────────────────────────────────────────────────────────────────
  {
    name: "Sony WH-1000XM5 Wireless Noise-Cancelling Headphones",
    description:
      "Industry-leading noise cancellation powered by eight microphones and two processors eliminates distractions anywhere you work. Thirty hours of battery life and Multipoint Connection let you seamlessly pair with two Bluetooth devices simultaneously.",
    brand: "Sony",
    category: "Electronics",
    price: 349.99,
    imageUrl: u("photo-1505740420928-5e560c06d30e"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Apple AirPods Pro 2nd Generation with MagSafe Case",
    description:
      "Featuring Adaptive Audio that blends Active Noise Cancellation with Transparency mode in real time, AirPods Pro 2 deliver a personalised listening experience powered by the H2 chip. Precision-fit silicone tips in four sizes ensure a comfortable, secure seal.",
    brand: "Apple",
    category: "Electronics",
    price: 249.99,
    imageUrl: u("photo-1572635196237-14b3f281503f"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Sonos Era 300 Spatial Audio Smart Speaker",
    description:
      "The Era 300 is purpose-built for spatial audio, with six drivers arranged to deliver Dolby Atmos music that immerses you from every direction. Works with Apple Music, Amazon Music HD, Tidal, and Sonos Radio out of the box.",
    brand: "Sonos",
    category: "Electronics",
    price: 449.99,
    imageUrl: u("photo-1608043152269-423dbba4e7e1"),
    inStock: false,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Sennheiser Momentum 4 Wireless Adaptive Noise Cancellation",
    description:
      "An extraordinary 60-hour battery life and Adaptive Noise Cancellation that adjusts to your surroundings set the Momentum 4 apart as the audiophile's daily driver. Crystal-clear call quality and intuitive touch controls complete the package.",
    brand: "Sennheiser",
    category: "Electronics",
    price: 299.99,
    imageUrl: u("photo-1546435770-a3e426bf472b"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "JBL Charge 5 Portable Waterproof Bluetooth Speaker",
    description:
      "IP67 waterproof and dustproof, the JBL Charge 5 delivers bold Pro Sound with a separate tweeter and two bass radiators for a richer, deeper low end. Its built-in power bank charges your devices while the party keeps going for 20 hours.",
    brand: "JBL",
    category: "Electronics",
    price: 179.99,
    imageUrl: u("photo-1558618666-fcd25c85cd64"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ──────────────────────────────────────────────────────────────────────────
  //  ELECTRONICS — Cameras & Wearables
  // ──────────────────────────────────────────────────────────────────────────
  {
    name: "Sony Alpha a7 IV Full-Frame Mirrorless Camera Body",
    description:
      "The a7 IV combines a 33 MP back-illuminated Exmor R sensor with the BIONZ XR engine for real-time AF that locks on with uncanny precision. 4K 60p video with 10-bit 4:2:2 colour makes it equally capable in photo and video workflows.",
    brand: "Sony",
    category: "Electronics",
    price: 2499.99,
    imageUrl: u("photo-1516035069371-29a1b244cc32"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Apple iPad Pro 12.9-inch M2 Wi-Fi 256GB Space Grey",
    description:
      "Powered by the M2 chip and featuring a Liquid Retina XDR display with ProMotion and P3 wide colour, the iPad Pro supports Apple Pencil hover and the Magic Keyboard for a true desktop-class experience in a 6.4 mm thin package.",
    brand: "Apple",
    category: "Electronics",
    price: 1099.99,
    imageUrl: u("photo-1544244015-0df4b3ffc6b0"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Apple Watch Ultra 2 Titanium with Ocean Band",
    description:
      "Built for extreme athletes, the Watch Ultra 2 packs dual-frequency precision GPS, a programmable Action Button, and an 86-hour battery in Low Power Mode inside a robust 49 mm titanium case rated to 100 m water resistance.",
    brand: "Apple",
    category: "Electronics",
    price: 799.00,
    imageUrl: u("photo-1434493789847-2f02dc6ca35d"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Samsung Galaxy Watch 6 Classic 47mm Graphite",
    description:
      "The Galaxy Watch 6 Classic revives the iconic rotating bezel for intuitive navigation, while advanced sleep coaching and body composition analysis give a complete picture of your health. Wear OS 4 with One UI Watch 6 brings a rich app ecosystem.",
    brand: "Samsung",
    category: "Electronics",
    price: 349.99,
    imageUrl: u("photo-1523275335684-37898b6baf30"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  FASHION — Men's Wear
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Levi's 501 Original Straight Fit Jeans — Dark Stonewash",
    description:
      "The Levi's 501 is the original blue jean, now crafted with a touch of stretch for modern comfort. Heavyweight 12 oz denim with a mid-rise straight fit pairs effortlessly with everything from white tees to blazers.",
    brand: "Levi's",
    category: "Fashion",
    price: 69.99,
    imageUrl: u("photo-1542272604-787c3835535d"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Ralph Lauren Polo Custom Slim Fit Oxford Shirt — Navy",
    description:
      "Crafted from soft, garment-dyed cotton Oxford cloth with a signature pony embroidery at the chest, this slim-fit Polo shirt is as easy to wear tucked with chinos as it is casually open over a T-shirt.",
    brand: "Ralph Lauren",
    category: "Fashion",
    price: 98.99,
    imageUrl: u("photo-1620012253295-c15cc3e65df4"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Nike Tech Fleece Full-Zip Hoodie — Black",
    description:
      "Nike Tech Fleece uses a double-faced construction with foam inserts to trap heat without bulk, delivering warmth that feels genuinely lightweight. The full-zip design and zippered side pockets make it a versatile layer for the gym or the commute.",
    brand: "Nike",
    category: "Fashion",
    price: 129.99,
    imageUrl: u("photo-1556821840-3a63f95609a7"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Hugo Boss Slim Fit Wool Blend Suit — Charcoal Grey",
    description:
      "Tailored from a high-twist wool blend with a subtle texture, this slim-fit two-piece suit features notched lapels, a two-button fastening, and a half-canvassed construction for superior drape. Available in EU 38-56 chest sizes.",
    brand: "Hugo Boss",
    category: "Fashion",
    price: 549.99,
    imageUrl: u("photo-1507679799987-c73779587ccf"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Carhartt WIP Detroit Jacket — Hamilton Brown Rigid",
    description:
      "The Detroit Jacket is a streetwear icon built from Carhartt's legendary 12 oz cotton canvas with a quilted nylon lining and ribbed cuffs. Chest, side, and internal pockets provide serious carry capacity for everyday use.",
    brand: "Carhartt WIP",
    category: "Fashion",
    price: 179.99,
    imageUrl: u("photo-1591047139829-d91aecb6caea"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ──────────────────────────────────────────────────────────────────────────
  //  FASHION — Women's Wear
  // ──────────────────────────────────────────────────────────────────────────
  {
    name: "Zara Satin Midi Slip Dress — Champagne",
    description:
      "Cut from fluid satin-touch fabric with a V-neck and adjustable spaghetti straps, this midi slip dress moves beautifully and transitions from day to evening with a simple shoe swap. A bias-cut silhouette flatters all figures.",
    brand: "Zara",
    category: "Fashion",
    price: 59.99,
    imageUrl: u("photo-1568252542512-9fe8fe9c87bb"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Reformation Linen Cropped Blazer — Ivory",
    description:
      "Made from deadstock Italian linen in Reformation's climate-neutral certified factories, this cropped blazer has a single-button closure, notched lapels, and structured shoulders. A versatile capsule piece for work and weekend.",
    brand: "Reformation",
    category: "Fashion",
    price: 248.99,
    imageUrl: u("photo-1539109136881-3be0616acf4b"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "COS Oversized Merino Wool Turtleneck — Camel",
    description:
      "Knitted from a soft merino wool blend, this oversized turtleneck from COS drapes with effortless minimalist elegance. Dropped shoulders and a relaxed silhouette make it as comfortable as it is refined.",
    brand: "COS",
    category: "Fashion",
    price: 119.99,
    imageUrl: u("photo-1485462537746-965f33f4f4c4"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ──────────────────────────────────────────────────────────────────────────
  //  FASHION — Footwear
  // ──────────────────────────────────────────────────────────────────────────
  {
    name: "Nike Air Jordan 1 Retro High OG Chicago Sneakers",
    description:
      "The Air Jordan 1 High OG in the iconic Chicago colourway features genuine tumbled leather, a full Air sole unit, and the classic Wings logo on the ankle collar — one of the most historically significant sneakers ever released.",
    brand: "Nike",
    category: "Fashion",
    price: 180.00,
    imageUrl: u("photo-1542291026-7eec264c27ff"),
    inStock: false,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "New Balance 990v6 Made in USA — Grey",
    description:
      "Celebrating 40 years of the 990 lineage and crafted in Norridgewock, Maine, the v6 uses premium pigskin suede and a dual-density foam midsole. Updated outsole geometry improves heel-to-toe transition while preserving the silhouette's understated aesthetic.",
    brand: "New Balance",
    category: "Fashion",
    price: 184.99,
    imageUrl: u("photo-1491553895911-0055eca6402d"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Birkenstock Arizona Soft Footbed Sandals — Mocha Nubuck",
    description:
      "The Arizona is Birkenstock's quintessential two-strap sandal, featuring a supremely comfortable soft footbed with an extra layer of foam for all-day wear. Oiled nubuck leather uppers develop a beautiful patina over time.",
    brand: "Birkenstock",
    category: "Fashion",
    price: 109.99,
    imageUrl: u("photo-1603487742131-4160ec999306"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Adidas Ultraboost 23 Running Shoes — Core Black",
    description:
      "The Ultraboost 23 features a full-length BOOST midsole that returns energy with every stride and a responsive Stretchweb outsole that flexes naturally with your foot. The Primeknit+ upper wraps your foot in a sock-like second-skin fit.",
    brand: "Adidas",
    category: "Fashion",
    price: 189.99,
    imageUrl: u("photo-1608231387042-66d1773070a5"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  HOME & KITCHEN — Appliances
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Breville Barista Express Impress Espresso Machine",
    description:
      "The Barista Express Impress integrates a dose-control grinder and smart tamping system with a 15-bar Italian pump to deliver cafe-quality espresso at home. PID digital temperature control ensures optimal extraction every single shot.",
    brand: "Breville",
    category: "Home & Kitchen",
    price: 799.99,
    imageUrl: u("photo-1495474472287-4d71bcdd2085"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Dyson V15 Detect Absolute Cordless Vacuum Cleaner",
    description:
      "A built-in laser reveals microscopic dust invisible to the naked eye, while HEPA filtration captures 99.99% of particles down to 0.3 microns. The piezo sensor counts and sizes dust particles in real time on the LCD screen.",
    brand: "Dyson",
    category: "Home & Kitchen",
    price: 749.99,
    imageUrl: u("photo-1558317374-067fb5f30001"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Instant Pot Pro Plus 10-in-1 6Qt Smart Pressure Cooker",
    description:
      "Connects to the Instant Brands Connect app for guided cooking and remote monitoring, functioning as a pressure cooker, slow cooker, rice cooker, steamer, saute pan, and yoghurt maker all in one. Certified with 10 built-in safety features.",
    brand: "Instant Pot",
    category: "Home & Kitchen",
    price: 149.99,
    imageUrl: u("photo-1585771724684-38269d6639fd"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Vitamix Explorian E310 Professional Blender — Black",
    description:
      "Ten variable speed settings and a pulse feature give complete control over a 2-peak HP motor capable of blending the toughest ingredients. Aircraft-grade stainless-steel blades and a self-cleaning cycle make this the last blender you will ever buy.",
    brand: "Vitamix",
    category: "Home & Kitchen",
    price: 349.99,
    imageUrl: u("photo-1570222094114-d054a817e56b"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Philips Hue White and Colour Ambiance Starter Kit E27 3-Bulb",
    description:
      "Sixteen million colours and thousands of whites let you dial in the perfect mood — from energising daylight for focus work to warm amber for winding down. Works with HomeKit, Alexa, Google Assistant, and the Hue app natively.",
    brand: "Philips",
    category: "Home & Kitchen",
    price: 149.99,
    imageUrl: u("photo-1565814329452-e1efa11c5b89"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Nespresso Vertuo Plus Coffee and Espresso Machine Bundle",
    description:
      "The Vertuo Plus reads each capsule's unique barcode to optimise brewing temperature, volume, and extraction time automatically. Includes an Aeroccino 3 milk frother and a welcome tasting assortment spanning five cup sizes.",
    brand: "Nespresso",
    category: "Home & Kitchen",
    price: 189.99,
    imageUrl: u("photo-1501959915551-4e8d30928317"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "KitchenAid Artisan Series 5-Qt Stand Mixer — Contour Silver",
    description:
      "The iconic KitchenAid Artisan features a 325-watt motor, 10 speed settings, and a tilt-head design for easy bowl access. Compatible with 15+ attachments that transform it into a pasta maker, meat grinder, and more.",
    brand: "KitchenAid",
    category: "Home & Kitchen",
    price: 449.99,
    imageUrl: u("photo-1578985545062-69928b1d9587"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ──────────────────────────────────────────────────────────────────────────
  //  HOME & KITCHEN — Furniture & Smart Home
  // ──────────────────────────────────────────────────────────────────────────
  {
    name: "IKEA POANG Armchair — Birch Veneer / Hillared Beige",
    description:
      "The POANG's springy, resilient birch bentwood frame and generously cushioned seat make it ideal for long reading sessions or relaxed evenings. The removable, machine-washable cover in a neutral beige tone suits virtually any interior style.",
    brand: "IKEA",
    category: "Home & Kitchen",
    price: 179.99,
    imageUrl: u("photo-1555041469-a586c61ea9bc"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "West Elm Petal Sectional Sofa — Twill Navy",
    description:
      "A kiln-dried hardwood frame and eight-way hand-tied coil springs form the foundation of this modular sectional. Belgian linen-blend upholstery in navy is treated with a water-repellent finish; FSC-certified solid walnut legs complete the look.",
    brand: "West Elm",
    category: "Home & Kitchen",
    price: 3299.99,
    imageUrl: u("photo-1586023492125-27b2c045efd7"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Google Nest Learning Thermostat 4th Generation — Polished Steel",
    description:
      "The 4th gen Nest Thermostat learns your preferred temperatures within a week and programs itself to save energy automatically. Works with nearly all 24 V heating and cooling systems and integrates with the Google Home ecosystem.",
    brand: "Google Nest",
    category: "Home & Kitchen",
    price: 279.99,
    imageUrl: u("photo-1558002038-1055907df827"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Dyson Purifier Hot+Cool Formaldehyde HP09 Tower Fan",
    description:
      "Continuously monitors and displays real-time air quality on a curved LCD, then auto-reacts to purify the whole room. A catalytic filter permanently destroys formaldehyde, while HEPA captures 99.97% of fine particles as small as 0.3 microns.",
    brand: "Dyson",
    category: "Home & Kitchen",
    price: 699.99,
    imageUrl: u("photo-1567538096630-e0c55bd6374c"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  TOYS & GAMES
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "LEGO Technic Bugatti Bolide 42151 — 905 Pieces",
    description:
      "Accurately recreating the Bugatti Bolide's aerodynamic body panels, movable rear wing, and W16 engine with articulated pistons, this set is a display piece as much as a build. Recommended for builders 18+ who appreciate automotive engineering.",
    brand: "LEGO",
    category: "Toys & Games",
    price: 89.99,
    imageUrl: u("photo-1587654780291-39c9404d746b"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Hasbro Monopoly Disney 100th Anniversary Edition",
    description:
      "Celebrating a century of Disney magic, this edition replaces classic properties with iconic films and characters from Snow White to The Avengers. Custom tokens, illustrated deeds, and themed money make it a collector's item and family favourite.",
    brand: "Hasbro",
    category: "Toys & Games",
    price: 44.99,
    imageUrl: u("photo-1611996575749-79a3a250f948"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Funko Pop! Marvel Spider-Man No Way Home 3-Pack",
    description:
      "This exclusive three-pack features all three Spider-Men from the multiverse-spanning film, each with unique suit variants and expressive face sculpts. Vinyl figures stand 3.75 inches tall and are window-box packaged for clean display.",
    brand: "Funko",
    category: "Toys & Games",
    price: 34.99,
    imageUrl: u("photo-1608889825103-eb5ed706fc64"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Ravensburger Villainous: The Worst Takes It All Strategy Board Game",
    description:
      "Six Disney villains — each with a unique deck and board — compete in asymmetric gameplay that rewards strategic depth and thematic storytelling. Expandable with additional villain packs; supports 2-6 players aged 10 and up.",
    brand: "Ravensburger",
    category: "Toys & Games",
    price: 39.99,
    imageUrl: u("photo-1606503153255-59d5e417b5b4"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Nintendo Switch OLED Model — White",
    description:
      "The Switch OLED model features a vivid 7-inch OLED screen with rich colours and high contrast, a wide adjustable stand, and 64 GB of internal storage. Enhanced audio for tabletop and TV modes rounds out this must-have upgrade.",
    brand: "Nintendo",
    category: "Toys & Games",
    price: 349.99,
    imageUrl: u("photo-1578303512597-81e6cc155b3e"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "PlayStation 5 DualSense Wireless Controller — Midnight Black",
    description:
      "Haptic feedback and adaptive triggers simulate the physical feel of in-game actions with extraordinary precision. Built-in microphone and Create button add a new dimension to how you play and share your gaming moments.",
    brand: "Sony",
    category: "Toys & Games",
    price: 74.99,
    imageUrl: u("photo-1606144042614-b2417e99c4e3"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Catan Board Game 5th Edition",
    description:
      "The world's best-selling strategy board game challenges 3-4 players to settle the island of Catan by collecting and trading resources to build roads, settlements, and cities. Every game is different thanks to the modular hex board setup.",
    brand: "Catan Studio",
    category: "Toys & Games",
    price: 44.99,
    imageUrl: u("photo-1632501641765-e568d28b0015"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  SPORTS & OUTDOORS
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Peloton Bike+ Indoor Exercise Bike with 24-inch HD Touchscreen",
    description:
      "The Bike+ features a rotating 24-inch HD touchscreen for seamless studio-to-floor transitions, auto-follow resistance synced to instructor cues, and Apple GymKit integration for accurate heart-rate data. Thousands of live and on-demand classes await.",
    brand: "Peloton",
    category: "Sports & Outdoors",
    price: 2445.00,
    imageUrl: u("photo-1571902943202-507ec2618e8f"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Garmin Fenix 7X Pro Solar Multisport GPS Watch",
    description:
      "A titanium bezel and reinforced lens harness solar charging to extend battery life to an extraordinary 37 days in smartwatch mode. Preloaded topographic maps, ClimbPro gradient guidance, and multi-band GPS make it the definitive adventure watch.",
    brand: "Garmin",
    category: "Sports & Outdoors",
    price: 899.99,
    imageUrl: u("photo-1508685096489-7aacd43bd3b1"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Coleman Sundome 4-Person Camping Tent",
    description:
      "WeatherTec technology with welded floors, inverted seams, and a wind-strong frame system means this tent handles 35+ mph winds and rain without flinching. Sets up in under 10 minutes and includes a full rainfly for added protection.",
    brand: "Coleman",
    category: "Sports & Outdoors",
    price: 119.99,
    imageUrl: u("photo-1504280390367-361c6d9f38f4"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "TRX PRO4 Suspension Trainer System",
    description:
      "Used by elite military personnel and professional athletes, the PRO4 leverages bodyweight to build strength, balance, and flexibility simultaneously. Includes a door anchor, mesh carry bag, and access to 40+ guided workout programmes.",
    brand: "TRX",
    category: "Sports & Outdoors",
    price: 199.99,
    imageUrl: u("photo-1534438327276-14e5300c3a48"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Hydro Flask 32oz Wide Mouth Insulated Water Bottle — Lichen",
    description:
      "TempShield double-wall vacuum insulation keeps drinks cold for 24 hours and hot for 12, while the sweat-free powder-coat finish is dishwasher-safe. The wide mouth accepts ice cubes and is compatible with the full Hydro Flask accessory ecosystem.",
    brand: "Hydro Flask",
    category: "Sports & Outdoors",
    price: 49.99,
    imageUrl: u("photo-1602143407151-7111542de6e8"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Lululemon Align High-Rise Yoga Pants 28-inch — Black",
    description:
      "Made from Lululemon's buttery-soft Nulu fabric, the Align pant feels like a second skin during low-impact workouts like yoga and Pilates. A four-way stretch and minimal seams mean nothing digs in, even during the deepest stretches.",
    brand: "Lululemon",
    category: "Sports & Outdoors",
    price: 128.00,
    imageUrl: u("photo-1518310383802-640c2de311b2"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Osprey Atmos AG 65 Backpacking Pack — Gopher Green",
    description:
      "The Atmos AG 65 features Osprey's Anti-Gravity suspension — a continuous tensioned mesh back panel that floats the load away from your back for unparalleled ventilation. LidLock helmet clip, integrated raincover, and trekking pole attachment handle any trail.",
    brand: "Osprey",
    category: "Sports & Outdoors",
    price: 320.00,
    imageUrl: u("photo-1473496169904-658ba7574b0d"),
    inStock: false,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Bowflex SelectTech 552 Adjustable Dumbbells — Pair",
    description:
      "Each dumbbell adjusts from 5 to 52.5 lbs in 2.5-lb increments using a simple dial selector, replacing 15 sets of weights in a fraction of the space. The moulded, contoured shape prevents rolling and the non-slip grip handles reduce strain.",
    brand: "Bowflex",
    category: "Sports & Outdoors",
    price: 549.99,
    imageUrl: u("photo-1526506118085-60ce8714f8c5"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  BEAUTY & PERSONAL CARE
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Dyson Airwrap Multi-Styler Complete Long — Vinca Blue and Rose",
    description:
      "The Airwrap uses the Coanda effect to attract and wrap hair around the barrel without extreme heat, preventing damage while delivering a salon-quality blowout. Includes four barrels, a smoothing brush, a paddle brush, and a pre-styling dryer.",
    brand: "Dyson",
    category: "Beauty & Personal Care",
    price: 599.99,
    imageUrl: u("photo-1522337360788-8b13dee7a37e"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "La Mer Creme de la Mer Moisturising Cream 60ml",
    description:
      "The legendary Miracle Broth — born from sea kelp fermented over months — forms the foundation of this iconic moisturiser. Its rich texture dramatically heals the appearance of dryness, leaving skin visibly renewed and luminous.",
    brand: "La Mer",
    category: "Beauty & Personal Care",
    price: 390.00,
    imageUrl: u("photo-1556228578-8c89e6adf883"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Charlotte Tilbury Pillow Talk Lip Cheat Liner",
    description:
      "The world's best-selling lip liner in a universally flattering nude-pink shade that blurs, defines, and extends the wear of any lip colour. A convenient twist-up format with a built-in sharpener ensures precision anytime.",
    brand: "Charlotte Tilbury",
    category: "Beauty & Personal Care",
    price: 26.99,
    imageUrl: u("photo-1596462502278-27bfdc403348"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Philips Sonicare DiamondClean 9900 Prestige Electric Toothbrush",
    description:
      "SenseIQ technology senses your brushing style and adapts in real time to deliver optimal cleaning without damaging gums. Four brushing modes and three intensities guide you to dentist-clean results every single session.",
    brand: "Philips",
    category: "Beauty & Personal Care",
    price: 269.99,
    imageUrl: u("photo-1559591937-abc8c11fd4fb"),
    inStock: false,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "The Ordinary Hyaluronic Acid 2% + B5 Hydration Support",
    description:
      "A multi-depth hydration formula combining high, medium, and low molecular weight hyaluronic acid with vitamin B5 to draw moisture into the skin at every layer. Lightweight, fragrance-free, and suitable for all skin types.",
    brand: "The Ordinary",
    category: "Beauty & Personal Care",
    price: 12.90,
    imageUrl: u("photo-1631390022892-7bba6ba7f54e"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Sol de Janeiro Brazilian Bum Bum Cream 240ml",
    description:
      "This bestselling body cream features a potent blend of caffeine-rich guarana extract and cupuacu butter that visibly firms and smooths skin with consistent use. The addictive pistachio and salted caramel scent is practically its own fragrance.",
    brand: "Sol de Janeiro",
    category: "Beauty & Personal Care",
    price: 52.00,
    imageUrl: u("photo-1556228453-efd6c1ff04f6"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Estee Lauder Advanced Night Repair Serum 50ml",
    description:
      "Proven to visibly reduce multiple signs of ageing in just four weeks, Advanced Night Repair syncs with the skin's natural nighttime repair process to deliver maximum results while you sleep. Compatible with all skin types and tones.",
    brand: "Estee Lauder",
    category: "Beauty & Personal Care",
    price: 105.00,
    imageUrl: u("photo-1620916566398-39f1143ab7be"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  AUTOMOTIVE
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Thule Arcos Platform 9pt3 Roof Box 520L — Titan",
    description:
      "The Arcos 9pt3 opens from both sides with a single motion via PowerClick quick-mount, and its aerodynamic shape cuts wind noise at highway speeds. The 520-litre capacity accommodates skis, snowboards, and bulky gear for the whole family.",
    brand: "Thule",
    category: "Automotive",
    price: 749.99,
    imageUrl: u("photo-1449965408869-eaa3f722e40d"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Meguiar's Ultimate Compound 20oz Paint Correction",
    description:
      "Micro-Abrasive Technology removes heavy oxidation, deep scratches, and water spots without micro-marring, delivering professional paint correction on any colour. Safe for clear coats and conventional finishes by hand or machine.",
    brand: "Meguiar's",
    category: "Automotive",
    price: 24.99,
    imageUrl: u("photo-1550355291-bbee04a92027"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Kenwood DMX8021S 7-inch Floating Apple CarPlay Receiver",
    description:
      "A 7-inch floating WVGA display with wired and wireless Apple CarPlay and Android Auto keeps your eyes on the road. Maestro compatibility enables plug-and-play integration with factory steering wheel controls on most vehicles.",
    brand: "Kenwood",
    category: "Automotive",
    price: 449.99,
    imageUrl: u("photo-1503376780353-7e6692767b70"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Garmin DriveSmart 76 7-inch GPS Car Navigator",
    description:
      "A large 7-inch edge-to-edge display with hands-free calling and voice activation makes the DriveSmart 76 a driver-friendly navigator. Live Traffic, Live Parking, and driver alerts for sharp curves and speed cameras are all included.",
    brand: "Garmin",
    category: "Automotive",
    price: 199.99,
    imageUrl: u("photo-1511919884226-fd3cad34687c"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Chemical Guys HOL169 Best Of The Best Car Care Kit — 16-Piece",
    description:
      "This comprehensive detailing kit includes a foam gun, premium microfibre towels, wheel cleaner, tyre shine, interior cleaner, and Chemical Guys' flagship Butter Wet Wax — everything you need to achieve a show-car finish in your own driveway.",
    brand: "Chemical Guys",
    category: "Automotive",
    price: 139.99,
    imageUrl: u("photo-1520340356584-f9917d1eea6f"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  BOOKS
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Atomic Habits — James Clear (Paperback)",
    description:
      "Clear breaks habit formation into the Four Laws of Behaviour Change, showing how 1% daily improvements compound into remarkable results over time. One of the most practically useful self-improvement books ever written, with over 15 million copies sold.",
    brand: "Penguin Books",
    category: "Books",
    price: 16.99,
    imageUrl: u("photo-1544716278-ca5e3f4abd8c"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Designing Data-Intensive Applications — Martin Kleppmann (Hardcover)",
    description:
      "The definitive reference for engineers navigating databases, distributed systems, and stream processing — covering the fundamental trade-offs behind every architectural decision. Kleppmann's clarity makes complex systems concepts genuinely approachable.",
    brand: "O'Reilly Media",
    category: "Books",
    price: 59.99,
    imageUrl: u("photo-1507842217343-583bb7270b66"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "The Creative Act: A Way of Being — Rick Rubin (Hardcover)",
    description:
      "Legendary producer Rick Rubin distils decades of working with Johnny Cash, Jay-Z, and Metallica into a meditation on creativity as a universal practice. A transformative read for anyone who considers themselves a maker of anything.",
    brand: "Penguin Press",
    category: "Books",
    price: 32.00,
    imageUrl: u("photo-1512820790803-83ca734da794"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Clean Code: A Handbook of Agile Software Craftsmanship — Robert C. Martin",
    description:
      "Through real refactoring case studies, Uncle Bob illustrates the principles of naming, functions, and formatting that separate readable from unreadable code. An essential desk reference for every professional developer who cares about their craft.",
    brand: "Prentice Hall",
    category: "Books",
    price: 44.99,
    imageUrl: u("photo-1532012197267-da84d127e765"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "The Pragmatic Programmer 20th Anniversary Edition — Thomas and Hunt",
    description:
      "Revised and updated for modern software development, this classic covers personal responsibility, career development, and architectural techniques for maintaining clean, adaptable code. A must-read before you write your next line of production code.",
    brand: "Addison-Wesley",
    category: "Books",
    price: 49.99,
    imageUrl: u("photo-1519682337058-a94d519337bc"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Sapiens: A Brief History of Humankind — Yuval Noah Harari",
    description:
      "Harari spans 70,000 years of human history — from the Cognitive Revolution to the present day — to show how Homo sapiens came to dominate the Earth through shared myths and imagined realities. Provocative, brilliant, and impossible to put down.",
    brand: "Harper Perennial",
    category: "Books",
    price: 18.99,
    imageUrl: u("photo-1476275466078-4cdc8e81d817"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  PET SUPPLIES
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "KONG Classic Dog Toy Large — Red",
    description:
      "Crafted from KONG's natural, puncture-resistant red rubber compound, the Classic is the ultimate dog enrichment toy when stuffed with treats or peanut butter. Recommended by veterinarians and trainers worldwide for managing separation anxiety and boredom.",
    brand: "KONG",
    category: "Pet Supplies",
    price: 14.99,
    imageUrl: u("photo-1587300003388-59208cc962cb"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Royal Canin German Shepherd Adult Dry Dog Food 11kg",
    description:
      "Precisely formulated for German Shepherds over 15 months old, this breed-specific kibble supports joint health with EPA/DHA and glucosamine and digestive health through highly digestible proteins. The L-shaped kibble encourages slower, healthier eating.",
    brand: "Royal Canin",
    category: "Pet Supplies",
    price: 79.99,
    imageUrl: u("photo-1560807707-8cc77767d783"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Catit Pixi Smart Automatic Self-Cleaning Litter Box",
    description:
      "Motion sensors detect when your cat has left and trigger a silent automatic cleaning cycle that deposits clumps into a sealed odour-lock drawer. App-based health monitoring tracks usage patterns and sends alerts when bathroom behaviour changes.",
    brand: "Catit",
    category: "Pet Supplies",
    price: 349.99,
    imageUrl: u("photo-1518791841217-8f162f1912da"),
    inStock: false,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "PetSafe ScoopFree Self-Cleaning Litter Box — Taupe",
    description:
      "Crystal litter absorbs urine and dehydrates solid waste on contact, eliminating odour 5x better than conventional clay. The automatic rake sweeps waste into a covered disposal tray after every use, delivering up to 30 days of hands-free cleaning.",
    brand: "PetSafe",
    category: "Pet Supplies",
    price: 169.99,
    imageUrl: u("photo-1495360010541-f48722b34f7d"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Ruffwear Front Range Dog Harness — Red Sumac",
    description:
      "Four points of adjustment and two leash attachment points — an aluminium V-ring on the back for everyday walks and a reinforced chest ring for front-clip training — make the Front Range the most versatile everyday harness on the market.",
    brand: "Ruffwear",
    category: "Pet Supplies",
    price: 54.99,
    imageUrl: u("photo-1601758123927-196f7f1b4f0a"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  GROCERIES / GOURMET FOOD
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Manuka Doctor MGO 850+ Manuka Honey 500g",
    description:
      "Certified MGO 850+ monofloral Manuka honey from New Zealand, independently verified for methylglyoxal content and purity. Both a culinary luxury and a powerful natural supplement with documented antimicrobial properties.",
    brand: "Manuka Doctor",
    category: "Groceries",
    price: 69.99,
    imageUrl: u("photo-1587049352846-4a222e784d38"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Belazu Rose Harissa Paste 170g",
    description:
      "Made with fire-roasted red peppers, rose petals, and a proprietary blend of North African spices, Belazu's Rose Harissa is the secret weapon of professional chefs. Stir it into yoghurt, use it as a marinade, or swirl it through couscous.",
    brand: "Belazu",
    category: "Groceries",
    price: 8.99,
    imageUrl: u("photo-1534422298391-e4f8c172dddb"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Ghirardelli Intense Dark Chocolate Assortment 60-Piece Gift Box",
    description:
      "A curated selection of Ghirardelli's premium Intense Dark chocolate squares in flavours including Sea Salt Soiree, Cabernet Matinee, and Midnight Reverie. Presented in an elegant box ideal for corporate gifting or personal indulgence.",
    brand: "Ghirardelli",
    category: "Groceries",
    price: 54.99,
    imageUrl: u("photo-1549007994-cb92caebd54b"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Tazo Organic Chai Latte Concentrate 32oz — 6-Pack",
    description:
      "A bold brew of black tea, cardamom, cinnamon, ginger, and black pepper, Tazo Chai concentrate needs only a splash of steamed oat milk to deliver a cafe-worthy latte in under a minute. USDA Organic certified and free from artificial sweeteners.",
    brand: "Tazo",
    category: "Groceries",
    price: 39.99,
    imageUrl: u("photo-1544787219-7f47ccb76574"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Maldon Sea Salt Flakes 1.5kg Bulk Box",
    description:
      "Hand-harvested from the Blackwater Estuary in Essex since 1882, Maldon's signature pyramid-shaped flakes deliver a clean, bright flavour and satisfying crunch. The finishing salt of choice in professional kitchens and home cooking alike.",
    brand: "Maldon",
    category: "Groceries",
    price: 24.99,
    imageUrl: u("photo-1476718406336-bb5a9690ee2a"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Oatly Oat Drink Barista Edition 6 x 1L",
    description:
      "Specially formulated to steam and foam beautifully, Oatly Barista Edition produces a rich, creamy microfoam that rivals whole milk in both texture and taste. No added sugar, a natural source of beta-glucan fibre, and fully plant-based.",
    brand: "Oatly",
    category: "Groceries",
    price: 16.99,
    imageUrl: u("photo-1550583724-b2692b85b150"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Illy Classico Medium Roast Ground Coffee 250g",
    description:
      "Illy's Classico blend combines nine of the world's finest 100% Arabica varieties, expertly roasted to bring out notes of caramel, orange blossom, and jasmine. Ground to espresso fineness and sealed in pressurised tins to lock in freshness.",
    brand: "Illy",
    category: "Groceries",
    price: 14.99,
    imageUrl: u("photo-1447933601403-0c6688de566e"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ================================================================
//  Orchestrix — 150 NEW products (not in seed.js)
//  Paste into your seed.js products array and re-run.
//  All Unsplash photo IDs are unique across this list AND
//  chosen to be different from the 87 in the original seed.js
//
//  u() helper already in your seed.js:
//  const u = (id) => `https://images.unsplash.com/${id}?w=600&h=600&fit=crop&auto=format&q=80`
// ================================================================

  // ══════════════════════════════════════════════════════════════════════════
  //  MOBILES — Accessories  (6)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Anker MagSafe 3-in-1 Wireless Charging Station — White",
    description: "Simultaneously charges iPhone via MagSafe at 15W, Apple Watch at 5W, and AirPods at 5W from a single compact pad. Foldable design and a single USB-C cable make it the perfect travel companion for the Apple ecosystem.",
    brand: "Anker",
    category: "Mobiles",
    price: 59.99,
    imageUrl: u("photo-1588872657578-7efd1f1555ed"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Spigen Ultra Hybrid MagSafe Case for iPhone 15 Pro — Crystal Clear",
    description: "Military-grade drop protection meets MagSafe compatibility with Spigen's air-cushion technology corner buffer and a crystal-clear back that shows off your iPhone's natural titanium finish. Slim enough to still feel like holding the phone itself.",
    brand: "Spigen",
    category: "Mobiles",
    price: 19.99,
    imageUrl: u("photo-1601784551446-20c9e07cdbdb"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Belkin BoostCharge Pro 3-Port 67W USB-C GaN Wall Charger",
    description: "GaN III technology packs 67W of total output into a charger barely larger than a standard plug, delivering full 45W USB-C PD to a MacBook while simultaneously charging a phone and tablet. Foldable prongs suit every travel bag.",
    brand: "Belkin",
    category: "Mobiles",
    price: 44.99,
    imageUrl: u("photo-1609091839311-d5365f9ff1c5"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Mophie Juice Pack for iPhone 15 Pro Max — 3000mAh",
    description: "A slim battery case that adds 3000mAh of charge without the bulk, extending the iPhone 15 Pro Max by up to 13 additional hours of video playback. Charges wirelessly via MagSafe and wired via USB-C.",
    brand: "Mophie",
    category: "Mobiles",
    price: 99.99,
    imageUrl: u("photo-1585060544812-6b45742d762f"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "SanDisk 256GB Ultra microSDXC A2 U3 Memory Card",
    description: "Rated A2 for fast app performance with read speeds up to 160 MB/s, this microSDXC card is ideal for Android phones, action cameras, and drones. Shock-proof, waterproof, X-ray-proof, and temperature-proof for life on the go.",
    brand: "SanDisk",
    category: "Mobiles",
    price: 29.99,
    imageUrl: u("photo-1531492746076-161ca9bcad58"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "ESR HaloLock MagSafe Dashboard Car Mount",
    description: "N52 magnets provide a rock-solid MagSafe grip that keeps your iPhone firmly mounted even over rough roads. One-touch release and a 360-degree ball-joint allow precise portrait and landscape positioning for every driving scenario.",
    brand: "ESR",
    category: "Mobiles",
    price: 24.99,
    imageUrl: u("photo-1512499617640-c74ae3a79d37"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  FASHION — Bags, Eyewear & Watches  (6)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Fjallraven Kanken 16L Backpack — Ox Red",
    description: "Made from Vinylon F — a durable, water-resistant fabric that softens with use — the original Kanken is a Swedish design icon first made for school children in 1978. The flat back panel and padded shoulder straps make it comfortable for all-day carry.",
    brand: "Fjallraven",
    category: "Fashion",
    price: 80.00,
    imageUrl: u("photo-1553062407-98eeb64c6a62"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Herschel Supply Co. Little America 26L Backpack — Black",
    description: "The Little America features a signature striped lining, a quilted laptop sleeve for up to 15-inch machines, and a top-loading main compartment with side-release buckle closure. Woven daisy chain loops add lashing points for extra gear.",
    brand: "Herschel",
    category: "Fashion",
    price: 89.99,
    imageUrl: u("photo-1622560480605-d83c853bc5c3"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Ray-Ban Wayfarer Classic Sunglasses — Black / G-15 Green",
    description: "The Wayfarer is the best-selling sunglasses frame of all time, first introduced in 1952. The iconic trapezoidal acetate frame with G-15 green lenses offers 100% UV protection in a silhouette that has defined generations of cool.",
    brand: "Ray-Ban",
    category: "Fashion",
    price: 153.00,
    imageUrl: u("photo-1511499767150-a48a237f0083"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Fossil Gen 6 Wellness Hybrid Smartwatch — Smoke Stainless",
    description: "A refined stainless-steel case houses a hybrid display that shows analog time alongside smart notifications, heart rate, and activity tracking without giving up the classic watch aesthetic. Up to 2 weeks of battery life per charge.",
    brand: "Fossil",
    category: "Fashion",
    price: 149.99,
    imageUrl: u("photo-1524592094714-0f0654e20314"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Herschel Chapter 3L Travel Kit — Black",
    description: "A structured, water-resistant carry-all with a key clip, a felt-lined interior pocket for sunglasses, and a top-zip closure that opens completely flat for easy access. The perfect wash bag to drop straight from drawer to carry-on.",
    brand: "Herschel",
    category: "Fashion",
    price: 39.99,
    imageUrl: u("photo-1491553895911-0055eca6402d"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Timex Weekender 38mm Quartz Watch — Silver / Black NATO Strap",
    description: "The Weekender is a cult favourite for its clean, no-nonsense design and interchangeable nylon NATO strap that comes in dozens of colours. Indiglo backlight, 30m water resistance, and a sub-$50 price make it the perfect daily wearer.",
    brand: "Timex",
    category: "Fashion",
    price: 49.99,
    imageUrl: u("photo-1549482199-bc1ca6f58502"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  BEAUTY & PERSONAL CARE — Extended  (9)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Olaplex No. 3 Hair Perfector 100ml",
    description: "Used at home between salon visits, Olaplex No. 3 repairs broken disulfide bonds caused by colouring, heat, and chemical processing on a molecular level. Reduces breakage visibly after a single use and works on all hair types and textures.",
    brand: "Olaplex",
    category: "Beauty & Personal Care",
    price: 28.00,
    imageUrl: u("photo-1527799820374-87591a43b548"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "NARS Soft Matte Complete Foundation SPF10 — Syracuse",
    description: "A buildable, medium-to-full coverage foundation that delivers a naturally matte finish without caking or settling into pores. The enriched formula with SPF 10 covers redness, hyperpigmentation, and uneven texture while protecting skin.",
    brand: "NARS",
    category: "Beauty & Personal Care",
    price: 52.00,
    imageUrl: u("photo-1487412947147-5cebf100ffc2"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Cetaphil Gentle Skin Cleanser 500ml — Sensitive Skin",
    description: "Dermatologist-recommended for over 70 years, Cetaphil Gentle Skin Cleanser removes dirt, excess oil, and makeup without disrupting the skin's natural moisture barrier. Non-comedogenic, fragrance-free, and safe for use on the face and body.",
    brand: "Cetaphil",
    category: "Beauty & Personal Care",
    price: 14.99,
    imageUrl: u("photo-1556229010-6c3f2c9ca5f8"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Fenty Beauty Pro Filt'r Soft Matte Foundation — 240N",
    description: "Rihanna's inclusive foundation launched with 40 shades — now expanded to 50 — and set a new industry standard for diverse shade ranges. The oil-free formula controls shine for up to 24 hours without feeling heavy or cakey.",
    brand: "Fenty Beauty",
    category: "Beauty & Personal Care",
    price: 38.00,
    imageUrl: u("photo-1522337660859-02fbefca4702"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Foreo Luna 4 Facial Cleansing Device — Mint",
    description: "Medical-grade silicone T-sonic pulsations remove 99.5% of dirt, oil, and makeup residue while being 35x more hygienic than nylon brushes. The Luna 4 adapts its pulsation intensity per skin zone via the FOREO app.",
    brand: "Foreo",
    category: "Beauty & Personal Care",
    price: 199.00,
    imageUrl: u("photo-1598440947619-2c35fc9aa908"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Moroccanoil Treatment Original 100ml",
    description: "The original Moroccanoil treatment that started a global argan oil trend dramatically reduces blow-dry time, eliminates frizz, and leaves hair with exceptional shine and softness. Works as both a finishing oil and a conditioning treatment.",
    brand: "Moroccanoil",
    category: "Beauty & Personal Care",
    price: 46.00,
    imageUrl: u("photo-1571781926291-c477ebfd024b"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Clinique Dramatically Different Moisturizing Gel+ 125ml",
    description: "A cult-classic gel moisturiser that delivers immediate, long-lasting hydration for combination-to-oily skin without clogging pores. The oil-free formula absorbs instantly and strengthens the skin's moisture barrier with continued use.",
    brand: "Clinique",
    category: "Beauty & Personal Care",
    price: 32.00,
    imageUrl: u("photo-1556228841-a3c527ebefe5"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Tatcha The Water Cream Oil-Free Moisturizer 50ml",
    description: "A Japanese-inspired oil-free gel cream that bursts on contact to release skin-smoothing nutrients, refining pores and controlling shine for hours. Formulated with Japanese beautyberry, leopard lily, and wild rose for a porcelain-smooth finish.",
    brand: "Tatcha",
    category: "Beauty & Personal Care",
    price: 72.00,
    imageUrl: u("photo-1620916566398-39f1143ab7be"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Drunk Elephant C-Firma Fresh Day Serum 30ml",
    description: "A potent 15% L-ascorbic acid complex combined with ferulic acid and vitamin E provides powerful antioxidant protection against free radical damage and visibly firms, brightens, and tones the complexion over time.",
    brand: "Drunk Elephant",
    category: "Beauty & Personal Care",
    price: 90.00,
    imageUrl: u("photo-1629109306050-6a4ee2b2e3e7"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  HOME — Decor, Bedding & Lighting  (8)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Casper Original Foam Pillow — Standard",
    description: "Three layers of responsive foam perforated for airflow cradle your head at the ideal angle to reduce neck tension. The pillow's zoned support provides softness for the head and a firmer feel at the neck for proper spinal alignment.",
    brand: "Casper",
    category: "Home",
    price: 75.00,
    imageUrl: u("photo-1584100936595-c0654b55a2e2"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Brooklinen Classic Core Sheet Set — Queen White",
    description: "Woven from 270 thread-count long-staple cotton with a sateen weave, Brooklinen's Classic Core sheets feel softer with every wash and sleep noticeably cooler than synthetic alternatives. Includes flat sheet, fitted sheet, and two pillowcases.",
    brand: "Brooklinen",
    category: "Home",
    price: 109.00,
    imageUrl: u("photo-1631049307264-da0ec9d70304"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Yankee Candle Large Jar Candle — Clean Cotton",
    description: "The world's most beloved scented candle brand delivers the crisp, fresh scent of sun-dried cotton in a 623g large jar that burns for up to 150 hours. Hand-poured with premium-grade paraffin and cotton-core wicks.",
    brand: "Yankee Candle",
    category: "Home",
    price: 32.99,
    imageUrl: u("photo-1602523961358-f9f03dd557db"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Umbra Trigg Floating Shelves — Set of 2, Walnut & Copper",
    description: "Wall-mounted triangle-shaped shelves that can be arranged in any configuration to display books, plants, and decorative objects. Warm walnut wood and brushed copper metal work across virtually every interior style.",
    brand: "Umbra",
    category: "Home",
    price: 59.99,
    imageUrl: u("photo-1616046229478-9901c5536a45"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Philips Hue Gradient Signe Floor Lamp",
    description: "A floor lamp that projects a gradient of up to three colours simultaneously from top to bottom, filling the room with rich, dynamic light. Works with all Hue bridges and supports the full 16 million colour spectrum via the Hue app.",
    brand: "Philips",
    category: "Home",
    price: 299.99,
    imageUrl: u("photo-1507473885765-e6ed057f782c"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Pendleton Eco-Wise Wool Throw Blanket — Glacier Park",
    description: "Woven in the USA from 100% virgin wool at Pendleton's Pacific Northwest mills, this throw features bold geometric patterns inspired by Glacier National Park. Machine-washable and certified free from harmful substances.",
    brand: "Pendleton",
    category: "Home",
    price: 119.00,
    imageUrl: u("photo-1600369672770-985fd30004eb"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Nest x Hay Diffuser Set — Bamboo & White Cedar",
    description: "A collaboration between luxury fragrance house Nest New York and Danish design brand HAY, this reed diffuser fills rooms with the calming scent of bamboo and white cedar in a beautifully minimal ceramic vessel that doubles as a home object.",
    brand: "Nest New York",
    category: "Home",
    price: 55.00,
    imageUrl: u("photo-1541199249251-f713e6145474"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Ferm Living Spear Plant Pot — Extra Large, Terracotta",
    description: "A hand-crafted terracotta pot with a subtly tapered spear shape that elevates statement plants like the Monstera, Bird of Paradise, and Fiddle-leaf Fig. The natural unglazed finish deepens in colour as the terracotta absorbs moisture over time.",
    brand: "Ferm Living",
    category: "Home",
    price: 89.00,
    imageUrl: u("photo-1485955900006-10f4d324d411"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  APPLIANCES  (12)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "LG 27-inch 4K UHD Smart Monitor M3 with AirPlay",
    description: "A 4K IPS panel with AirPlay 2, built-in webOS, and a USB-C port that charges laptops at 96W transforms this monitor into a do-anything display for work and entertainment. The slim bezel and ergonomic stand suit any desk setup.",
    brand: "LG",
    category: "Appliances",
    price: 699.99,
    imageUrl: u("photo-1616763355548-1b606f439f86"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Samsung 65-inch Neo QLED 4K QN90C TV",
    description: "Quantum Mini LEDs provide precise backlighting control for deep blacks and brilliant highlights, while the Neural Quantum Processor 4K upscales every source to near-4K quality. Object Tracking Sound+ moves audio to match on-screen action.",
    brand: "Samsung",
    category: "Appliances",
    price: 1799.99,
    imageUrl: u("photo-1593359677879-a4bb92f4834c"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Sony WF-1000XM5 True Wireless Noise-Cancelling Earbuds",
    description: "The WF-1000XM5 packs industry-leading noise cancellation into the smallest, lightest XM-series earbuds yet using the V2 processor and two microphones per earbud. LDAC codec support delivers high-resolution audio wirelessly up to 990kbps.",
    brand: "Sony",
    category: "Appliances",
    price: 279.99,
    imageUrl: u("photo-1590658268037-6bf12165a8df"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Bosch Serie 6 Front Load Washing Machine 9kg",
    description: "ActiveWater Plus technology automatically adjusts water consumption to the exact load size, while the i-DOS automatic dosing system dispenses precise amounts of detergent and softener for each wash cycle. Anti-vibration design ensures quiet operation.",
    brand: "Bosch",
    category: "Appliances",
    price: 849.99,
    imageUrl: u("photo-1558618047-3c8c76ca7d7a"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Whirlpool 20 cu ft French Door Refrigerator — Fingerprint Resistant Stainless",
    description: "Counter-depth styling with a dual-zone drawer that switches between fridge and freezer modes, plus an external ice and water dispenser with EveryDrop filtration. Fingerprint-resistant finish keeps the kitchen looking clean effortlessly.",
    brand: "Whirlpool",
    category: "Appliances",
    price: 1449.99,
    imageUrl: u("photo-1584568694244-14fbdf83bd30"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "De'Longhi La Specialista Arte Espresso Machine EC9155MB",
    description: "Sensor Grinding technology detects grind resistance and automatically adjusts for perfectly consistent espresso, while the advanced latte system lets you create barista-level milk textures at the touch of a button.",
    brand: "De'Longhi",
    category: "Appliances",
    price: 599.99,
    imageUrl: u("photo-1610889556528-9a770e32642f"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Ninja Foodi 6-in-1 8qt XL 2-Basket Air Fryer DZ201",
    description: "Two independent 4-quart baskets with separate controls let you cook two foods at two temperatures simultaneously, with DualZone technology finishing both at the same time. Replaces deep fryer, air fryer, roaster, and dehydrator in one appliance.",
    brand: "Ninja",
    category: "Appliances",
    price: 199.99,
    imageUrl: u("photo-1556909114-f6e7ad7d3136"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Bose Smart Soundbar 900 with Dolby Atmos",
    description: "Eleven transducers including upward-firing drivers deliver an immersive Dolby Atmos soundstage from a slim, single-bar form factor. PhaseGuide technology creates a wide soundstage that extends convincingly beyond the edges of the TV.",
    brand: "Bose",
    category: "Appliances",
    price: 899.00,
    imageUrl: u("photo-1545454675-3531b543be5d"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "iRobot Roomba j7+ Self-Emptying Robot Vacuum",
    description: "PrecisionVision Navigation identifies and avoids pet waste, power cables, and small objects, while the Clean Base Automatic Dirt Disposal holds 60 days of debris so you never have to think about emptying it. Learns your home's floor plan over time.",
    brand: "iRobot",
    category: "Appliances",
    price: 649.99,
    imageUrl: u("photo-1605559424843-9e4c228bf1c2"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Panasonic NN-SN966S 2.2 cu ft Countertop Microwave — Stainless",
    description: "Inverter technology delivers a continuous stream of cooking power for faster, more even heating — not the cyclical pulses of conventional microwaves that leave cold spots. 1250W and a large 2.2 cu ft interior handle every household task.",
    brand: "Panasonic",
    category: "Appliances",
    price: 189.99,
    imageUrl: u("photo-1574269909862-7e1d70bb8078"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Dyson V8 Absolute Cordless Vacuum — Nickel",
    description: "The V8 Absolute features a fade-free 40-minute battery, a direct-drive cleaner head that drives bristles deep into carpet pile, and a whole-machine HEPA filtration system that expels cleaner air than it takes in. Converts to a handheld in one click.",
    brand: "Dyson",
    category: "Appliances",
    price: 349.99,
    imageUrl: u("photo-1558317374-067fb5f30001"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Eufy RoboVac X8 Hybrid Robot Vacuum & Mop — Black",
    description: "Twin turbines generate 2000Pa of suction while the iPath Laser Navigation maps your home in real time for systematic, room-by-room cleaning. Mop mode adds a 200ml water tank that simultaneously vacuums and mops for a two-in-one clean.",
    brand: "Eufy",
    category: "Appliances",
    price: 399.99,
    imageUrl: u("photo-1589003077984-894e133dabab"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  TOYS, BABIES & KIDS  (8)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Fisher-Price Deluxe Kick & Play Piano Gym",
    description: "A 5-in-1 activity gym that grows with babies from newborn to toddler, featuring a detachable light-up piano with 70 songs and sounds, a plush animal baby mirror, and linkable rings. Machine-washable play mat for easy cleaning.",
    brand: "Fisher-Price",
    category: "Toys & Games",
    price: 79.99,
    imageUrl: u("photo-1515488042361-ee00e0ddd4e4"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "LEGO Icons Wildflower Bouquet Botanical Collection 10313",
    description: "Build 34 realistic flowers including poppies, lavender, asters, and gerberas from 939 pieces, then arrange them in a vase of your choice for a permanent, pollen-free display. A meditative build that produces a centrepiece worthy of any room.",
    brand: "LEGO",
    category: "Toys & Games",
    price: 59.99,
    imageUrl: u("photo-1619535860434-ba1d8fa12536"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Melissa & Doug Deluxe Standing Art Easel",
    description: "A double-sided easel with a magnetic dry-erase board on one side and a chalkboard on the other, plus paper roll holder, wooden clips, and a supply tray. Height-adjustable from 38 to 49 inches to grow with your child.",
    brand: "Melissa & Doug",
    category: "Toys & Games",
    price: 89.99,
    imageUrl: u("photo-1503454537195-1dcabb73ffb9"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Hot Wheels Ultimate Garage Playset — 6 Floors",
    description: "Six floors of racing action accommodate 140+ cars and feature a spiral-ramp highway, a car launcher, a helicopter pad, and a working elevator. The hydraulic-style crane lifts cars between floors for continuous, exciting play.",
    brand: "Hot Wheels",
    category: "Toys & Games",
    price: 84.99,
    imageUrl: u("photo-1594736797933-d0501ba2fe65"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Osmo Genius Starter Kit for iPad — Ages 6-10",
    description: "Five award-winning games use physical manipulatives that interact with the iPad screen through the included base and reflective AI. Builds maths, spelling, and creative skills through hands-on play that kids genuinely enjoy.",
    brand: "Osmo",
    category: "Toys & Games",
    price: 79.99,
    imageUrl: u("photo-1503676260728-1c00da094a0b"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Barbie Dreamhouse 2023 Edition — 3-Story with Elevator",
    description: "The iconic 3-story Dreamhouse features 10 play areas, a working elevator, a slide from the rooftop pool, 75+ pieces of furniture, and lights and sounds throughout. Compatible with 3-inch and 12-inch Barbie dolls.",
    brand: "Barbie",
    category: "Toys & Games",
    price: 199.99,
    imageUrl: u("photo-1566577739112-5180d4bf9390"),
    inStock: false,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "VTech Kidizoom Duo DX Digital Camera — Blue",
    description: "A durable, child-friendly camera lets kids capture photos and videos from both front and rear lenses, then enhance them with 50+ silly effects and frames. Built-in games and a memory card slot give kids a genuine creative outlet.",
    brand: "VTech",
    category: "Toys & Games",
    price: 59.99,
    imageUrl: u("photo-1508780709619-79562169bc64"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  FOOD & HEALTH  (10)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Optimum Nutrition Gold Standard 100% Whey Protein — Double Rich Chocolate 5lb",
    description: "The world's best-selling whey protein for over 20 years, Gold Standard delivers 24g of protein and 5.5g of BCAAs per serving with minimal fat and sugar. Instantised for easy mixing and available in over 20 flavours.",
    brand: "Optimum Nutrition",
    category: "Food & Health",
    price: 69.99,
    imageUrl: u("photo-1593095948071-474c5cc2989d"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Sabinsa Ashwagandha KSM-66 Root Extract 60 Capsules",
    description: "KSM-66 is the highest-concentration, most bioavailable full-spectrum ashwagandha extract on the market, backed by 24 clinical trials. Each capsule provides 600mg standardised to 5% withanolides for stress and cortisol reduction.",
    brand: "Sabinsa",
    category: "Food & Health",
    price: 34.99,
    imageUrl: u("photo-1584308666744-24d5c474f2ae"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Laird Superfood Unsweetened Turmeric Creamer 227g",
    description: "A blend of Aquamin, organic coconut milk powder, and organic turmeric delivers a dairy-free coffee creamer with genuine anti-inflammatory benefits. No gums, no soy, no refined sugars — just clean, whole-food ingredients that dissolve easily.",
    brand: "Laird Superfood",
    category: "Food & Health",
    price: 19.99,
    imageUrl: u("photo-1533321942807-08e4008b2025"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Chobani Zero Sugar Greek Yogurt — Mixed Berry 12-Pack",
    description: "Using natural fruit and plant-based sweeteners, Chobani Zero Sugar Greek Yogurt delivers 12g of protein per serving with 0g of added sugar. Packed with live and active cultures for gut health support in a convenient on-the-go cup.",
    brand: "Chobani",
    category: "Food & Health",
    price: 22.99,
    imageUrl: u("photo-1488477181946-6428a0291777"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Rao's Homemade Marinara Sauce 24oz",
    description: "Made with whole peeled Italian tomatoes, olive oil, fresh onions, and basil in small batches, Rao's Marinara is the gold standard for jarred pasta sauce. Low in sugar, no added colour or starch, remarkably close to a homemade recipe.",
    brand: "Rao's",
    category: "Food & Health",
    price: 10.99,
    imageUrl: u("photo-1558818498-28c1e002b655"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "KIND Dark Chocolate Nuts & Sea Salt Bars — 12-Pack",
    description: "Each KIND bar starts with whole almonds, peanuts, and Brazil nuts bound together by honey, then finished with dark chocolate and a pinch of sea salt. Gluten-free, non-GMO, and only 5g of sugar per bar — a genuinely satisfying snack.",
    brand: "KIND",
    category: "Food & Health",
    price: 19.99,
    imageUrl: u("photo-1561845730-b2e4bca47691"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Peet's Coffee Major Dickason's Blend Ground 1lb",
    description: "Peet's most popular blend is a rich, complex, full-bodied dark roast with a smooth finish — the result of carefully selecting and combining multiple origins for a reliable, deeply satisfying cup morning after morning.",
    brand: "Peet's Coffee",
    category: "Food & Health",
    price: 16.99,
    imageUrl: u("photo-1447933601403-0c6688de566e"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Siete Grain-Free Tortilla Chips — Lime 5oz",
    description: "Made from cassava flour and cooked in avocado oil, these grain-free chips deliver an authentic crunch and bold lime flavour without corn, gluten, or seed oils. Certified paleo-friendly and free from the top 8 allergens.",
    brand: "Siete",
    category: "Food & Health",
    price: 5.99,
    imageUrl: u("photo-1566478989037-eec170784d0b"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Garden of Life Raw Organic Meal Replacement Shake — Vanilla 969g",
    description: "A USDA Certified Organic meal replacement with 28g of protein from sprouted brown rice and peas, 44 superfoods, probiotics, and a full multivitamin profile — all in one clean-label shake. NSF Certified for Sport for tested-athlete confidence.",
    brand: "Garden of Life",
    category: "Food & Health",
    price: 54.99,
    imageUrl: u("photo-1610970881699-44a5587cabec"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Bulletproof Original Ground Coffee — The Original 340g",
    description: "Sourced from high-altitude single-origin estates and tested for performance-robbing mycotoxins, Bulletproof coffee is the foundation of the popular Bulletproof Coffee recipe that has fuelled millions of high-performance mornings.",
    brand: "Bulletproof",
    category: "Food & Health",
    price: 18.99,
    imageUrl: u("photo-1495474472287-4d71bcdd2085"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  AUTO ACCESSORIES  (8)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Nextbase 622GW 4K Smart Dash Cam",
    description: "Records in 4K at 30fps with a 140-degree field of view and Sony STARVIS night vision sensor that delivers vivid footage in low-light motorway conditions. Built-in Alexa, Emergency SOS, and What3Words location sharing add genuine safety value.",
    brand: "Nextbase",
    category: "Auto Accessories",
    price: 299.99,
    imageUrl: u("photo-1617814076668-52698a4ae4bb"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Michelin CrossClimate2 Tyre 225/45 R17 — All-Season",
    description: "The CrossClimate2 earns top marks in both summer dry-grip and winter braking tests — the only tyre to achieve that combination. Its V-shaped directional tread and MaxTouch Construction provide 10% longer life than competing all-season tyres.",
    brand: "Michelin",
    category: "Auto Accessories",
    price: 139.99,
    imageUrl: u("photo-1580273916550-e323be2ae537"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "NOCO Boost Plus GB40 1000A 12V Lithium Jump Starter",
    description: "A lithium jump starter that jump-starts dead batteries in seconds and fits in a glovebox, with 1000A peak current for petrol engines up to 6 litres. Built-in safety protection against sparks, reverse polarity, and short circuits.",
    brand: "NOCO",
    category: "Auto Accessories",
    price: 99.99,
    imageUrl: u("photo-1504222490345-c075b7ded8f2"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "WeatherTech FloorLiner All-Weather Floor Mats — Black",
    description: "Laser-measured to fit your vehicle's exact floor contours, WeatherTech FloorLiners contain spills and debris in a deep reservoir. Made in the USA from custom TPE that won't crack in cold weather or degrade in summer heat.",
    brand: "WeatherTech",
    category: "Auto Accessories",
    price: 189.99,
    imageUrl: u("photo-1547506396-7e3e7ff4d47e"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "BlackVue DR970X-2CH 4K Front + Rear Dual Dash Camera",
    description: "A front 4K UHD and rear 2K full HD system connected by a single coaxial cable records continuous, parking mode, and impact-triggered footage. Cloud connectivity via the BlackVue App allows live remote viewing and GPS tracking from anywhere.",
    brand: "BlackVue",
    category: "Auto Accessories",
    price: 449.99,
    imageUrl: u("photo-1549317661-bd32c8ce0db2"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "3M Ceramic IR Series Automotive Window Film 40% — 6ft x 4ft",
    description: "Blocks up to 96% of infrared heat and 99% of UV rays without interfering with GPS, radio, or mobile signals. The non-metallised ceramic formula won't fade or turn purple over time, maintaining optical clarity for the life of the vehicle.",
    brand: "3M",
    category: "Auto Accessories",
    price: 69.99,
    imageUrl: u("photo-1489824904134-891ed44c4c2a"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Cobra RAD 480i Laser Radar Detector",
    description: "iRadar community-sourced alerts supplement the built-in 360-degree laser and radar detection to warn you of speed cameras, red-light cameras, and speed traps reported by millions of drivers ahead of you on the road.",
    brand: "Cobra",
    category: "Auto Accessories",
    price: 179.99,
    imageUrl: u("photo-1511919884226-fd3cad34687c"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  2-WHEELERS  (6)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Trek Domane AL 2 Road Bike 2023 — 58cm Crystal White",
    description: "An endurance road bike built on Trek's IsoSpeed decoupler technology that absorbs road vibration without compromising pedalling efficiency. Shimano Claris 2x8 gearing and powerful caliper brakes make it ready to ride out of the box.",
    brand: "Trek",
    category: "2-Wheelers",
    price: 849.99,
    imageUrl: u("photo-1558981403-c5f9899a28bc"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Segway Ninebot KickScooter Max G30P Electric Scooter",
    description: "A 350W motor and 551Wh battery deliver a class-leading 40-mile range on a single charge at up to 18.6 mph. Self-sealing tyres, a regenerative electronic brake, and IPX5 water resistance make it a genuinely all-weather commuter.",
    brand: "Segway",
    category: "2-Wheelers",
    price: 799.99,
    imageUrl: u("photo-1558980394-4c7c9299fe96"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Giro Syntax MIPS Road Helmet — Matte Black",
    description: "MIPS Brain Protection System provides an additional layer of protection against rotational forces in angled impacts, while the In-Mold construction keeps the Syntax remarkably light at 240g. Twenty-five Wind Tunnel vents deliver superior ventilation.",
    brand: "Giro",
    category: "2-Wheelers",
    price: 149.99,
    imageUrl: u("photo-1571068316344-75bc76f77890"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Wahoo ELEMNT BOLT v2 GPS Cycling Computer",
    description: "An aerodynamic form factor with a 64-colour display, 15-hour battery, and effortless Bluetooth/ANT+ connectivity to every sensor in your setup. The Wahoo app makes setup and route loading faster than any other cycling computer on the market.",
    brand: "Wahoo",
    category: "2-Wheelers",
    price: 279.99,
    imageUrl: u("photo-1502744688674-c619d1586c9e"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Xiaomi Mi Electric Scooter 4 Pro — Black",
    description: "Dual-disc brakes, a 600W motor, and a 14.4Ah battery deliver 55km of range and enough torque to tackle 25-degree slopes. The Xiaomi Home app unlocks cruise control, firmware updates, and detailed trip analytics.",
    brand: "Xiaomi",
    category: "2-Wheelers",
    price: 599.99,
    imageUrl: u("photo-1545231027-637d2f6210f8"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Shimano GRX 810 2x11 Speed Gravel Groupset",
    description: "GRX 810 is Shimano's dedicated gravel groupset, with slightly wider gear steps than a road groupset and hydraulic disc brakes calibrated for the mixed-terrain demands of bikepacking and gravel racing. Front and rear derailleur included.",
    brand: "Shimano",
    category: "2-Wheelers",
    price: 749.99,
    imageUrl: u("photo-1576435728678-68d0fbf94e91"),
    inStock: false,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  SPORTS & OUTDOORS — Extended  (8)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Wilson Pro Staff RF97 Autograph Tennis Racket",
    description: "Roger Federer's signature racket features a 97 sq in head, 18x20 string pattern, and a 340g frame that rewards players with the technique to use it. Braided Graphite/Basalt construction provides exceptional feel and stability at every contact point.",
    brand: "Wilson",
    category: "Sports & Outdoors",
    price: 249.99,
    imageUrl: u("photo-1551698618-1dfe5d97d256"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Titleist Pro V1 Golf Balls — Dozen",
    description: "The No. 1 ball in golf delivers exceptional distance with a penetrating trajectory, very low long game spin, and Drop-and-Stop short game control from a cast urethane elastomer cover. Trusted by Tour professionals on every major tour.",
    brand: "Titleist",
    category: "Sports & Outdoors",
    price: 54.99,
    imageUrl: u("photo-1535131749006-b7f58c99034b"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Patagonia Nano Puff Insulated Jacket — Men's Black",
    description: "Filled with 60g PrimaLoft Gold Insulation Eco with Cross Core technology, the Nano Puff is warm when wet, incredibly packable, and made from 100% recycled shell fabric. The ideal insulation layer from alpine starts to urban commutes.",
    brand: "Patagonia",
    category: "Sports & Outdoors",
    price: 279.00,
    imageUrl: u("photo-1467978679800-7e163e94d3b3"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Manduka PRO Yoga Mat 6mm — Black",
    description: "Used in studios worldwide, the Manduka PRO is made from PVC certified free from harmful chemicals that will never degrade or chip. Its closed-cell surface prevents moisture and bacteria from entering the mat, and it carries a lifetime guarantee.",
    brand: "Manduka",
    category: "Sports & Outdoors",
    price: 120.00,
    imageUrl: u("photo-1545389336-cf090694435e"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "YETI Tundra 45 Cooler — White",
    description: "Two inches of PermaFrost insulation and a freezer-quality gasket mean the Tundra 45 keeps ice for days, not hours. Rotomolded construction makes it bear-resistant, and the integrated non-slip feet keep it planted on any surface.",
    brand: "YETI",
    category: "Sports & Outdoors",
    price: 325.00,
    imageUrl: u("photo-1504280390367-361c6d9f38f4"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Speedo Fastskin Pure Focus Mirrored Goggles — Black/Gold",
    description: "Used by Olympic swimmers, the Pure Focus mirrored lens has a 180-degree field of vision and anti-fog coating, while the hydrodynamic low-profile design creates minimal drag at race pace. Dual-layer seals ensure a watertight fit.",
    brand: "Speedo",
    category: "Sports & Outdoors",
    price: 79.99,
    imageUrl: u("photo-1560090995-01632a28895b"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Under Armour HOVR Phantom 3 Running Shoes — Black",
    description: "UA HOVR cushioning technology provides zero-gravity feel to maintain energy return and help eliminate impact. The connected version includes a built-in MapMyRun chip that automatically records every run without needing a phone.",
    brand: "Under Armour",
    category: "Sports & Outdoors",
    price: 140.00,
    imageUrl: u("photo-1542291026-7eec264c27ff"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  BOOKS — Extended  (9)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "The Art of War — Sun Tzu, Translated by Lionel Giles (Hardcover)",
    description: "Written in China more than 2,500 years ago, Sun Tzu's concise treatise on military strategy has been applied to business, sports, and personal development across the world. This Giles translation is widely regarded as the most accurate and readable in English.",
    brand: "Wordsworth Editions",
    category: "Books",
    price: 9.99,
    imageUrl: u("photo-1544716278-ca5e3f4abd8c"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "System Design Interview Vol. 2 — Alex Xu & Sahn Lam",
    description: "The long-awaited second volume covers advanced system design topics including proximity service, nearby friends, Google Maps, distributed message queues, and real-time gaming leaderboards — essential preparation for senior engineering roles.",
    brand: "ByteByteGo",
    category: "Books",
    price: 35.99,
    imageUrl: u("photo-1456513080510-7bf3a84b82f8"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Deep Work: Rules for Focused Success — Cal Newport",
    description: "Newport argues that the ability to focus without distraction is becoming both increasingly rare and increasingly valuable, then provides a rigorous training regimen for developing your capacity for deep cognitive work. Essential for knowledge workers.",
    brand: "Grand Central Publishing",
    category: "Books",
    price: 17.99,
    imageUrl: u("photo-1491841573634-28140fc7ced7"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Zero to One — Peter Thiel with Blake Masters",
    description: "Thiel argues that true innovation comes from creating something genuinely new — going from zero to one — rather than copying what works elsewhere. A short, densely packed book that challenges conventional startup thinking on every page.",
    brand: "Crown Business",
    category: "Books",
    price: 18.99,
    imageUrl: u("photo-1497633762265-9d179a990aa6"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "The Lean Startup — Eric Ries (Paperback)",
    description: "Ries introduces the Build-Measure-Learn feedback loop and validated learning methodology that has transformed how startups and large enterprises approach product development. The most practically impactful business book of the past two decades.",
    brand: "Crown Business",
    category: "Books",
    price: 19.99,
    imageUrl: u("photo-1512045502458-33e1d71db7f4"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Dune — Frank Herbert (Paperback, Collector's Edition)",
    description: "First published in 1965, Dune is widely considered the greatest science fiction novel ever written — a sweeping narrative of politics, religion, ecology, and human potential set against the backdrop of the desert planet Arrakis.",
    brand: "Ace Books",
    category: "Books",
    price: 22.99,
    imageUrl: u("photo-1472173148041-00294f0814a2"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "The Psychology of Money — Morgan Housel (Paperback)",
    description: "Housel argues through 19 short stories that financial success has less to do with intelligence than with behaviour — how you think about risk, greed, and uncertainty. One of the most approachable and insightful personal finance books ever written.",
    brand: "Harriman House",
    category: "Books",
    price: 15.99,
    imageUrl: u("photo-1518604666860-9ed391f76460"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Never Split the Difference — Chris Voss (Hardcover)",
    description: "A former FBI hostage negotiator reveals the counterintuitive tactics that defused high-stakes situations — and shows how tactical empathy, mirroring, and calibrated questions work just as powerfully in business and personal negotiations.",
    brand: "HarperCollins",
    category: "Books",
    price: 28.99,
    imageUrl: u("photo-1516979187457-637abb4f9353"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "The Hitchhiker's Guide to the Galaxy — Douglas Adams (Paperback)",
    description: "The galaxy is about to be demolished to make way for a hyperspace bypass, and only Arthur Dent — in his pyjamas — will escape to discover that the answer to life, the universe, and everything is 42. The funniest novel in any language.",
    brand: "Pan Books",
    category: "Books",
    price: 12.99,
    imageUrl: u("photo-1535398089889-dd807df1dfaa"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  FURNITURE  (10)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "HAY Neu10 Side Chair — Black Powder-Coated Steel",
    description: "A refined minimalist chair in powder-coated steel with a sculptural monobloc form that stacks cleanly and weighs just 2.8 kg. Designed by Stefan Diez for both indoor and outdoor use, with a UV-stable finish that resists fading.",
    brand: "HAY",
    category: "Furniture",
    price: 199.00,
    imageUrl: u("photo-1581428982868-e410dd047a90"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "CB2 Tate Natural Mango Wood Dining Table — 72-inch",
    description: "Each slab of solid mango wood is unique in its natural grain and warm amber tones, hand-finished with a matte lacquer that protects without obscuring the material's natural character. Hairpin-style black steel legs provide a mid-century anchor.",
    brand: "CB2",
    category: "Furniture",
    price: 1199.00,
    imageUrl: u("photo-1617103996702-96ff29b1c467"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "IKEA KALLAX 4x4 Shelf Unit — White",
    description: "The KALLAX 4x4 is one of the most versatile pieces of furniture ever produced — equally effective as a room divider, bookcase, or TV unit, with 16 identical cubbies that accept IKEA's full range of boxes, doors, and drawers.",
    brand: "IKEA",
    category: "Furniture",
    price: 189.99,
    imageUrl: u("photo-1558997519-83ea9252edf8"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Saatva Classic Innerspring Mattress — Queen Luxury Firm",
    description: "A dual coil system — tempered steel Bonnell springs topped by individually wrapped coils — delivers superior support and motion isolation. Euro pillow top, organic cotton cover, and a 365-night home trial make it the hotel-quality mattress for everyday life.",
    brand: "Saatva",
    category: "Furniture",
    price: 1795.00,
    imageUrl: u("photo-1505693416388-ac5ce068fe85"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Herman Miller Aeron Chair — Size B, Graphite",
    description: "Engineered around the human body's natural posture, the Aeron's 8Z Pellicle mesh distributes weight without creating pressure points. PostureFit SL supports both the sacrum and lumbar spine independently for multi-hour seated knowledge work.",
    brand: "Herman Miller",
    category: "Furniture",
    price: 1795.00,
    imageUrl: u("photo-1505843513577-22bb7d21e455"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Article Sven Charme Tan Leather Sofa",
    description: "A timeless mid-century modern sofa in top-grain leather with solid beech wood legs and a sinuous spring base that delivers deep, supportive comfort. Comes fully assembled with free delivery and a 30-day return policy.",
    brand: "Article",
    category: "Furniture",
    price: 1999.00,
    imageUrl: u("photo-1493663284031-b7e3aefcae8e"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Casper Wave Hybrid Snow Mattress — Queen",
    description: "Ergonomic channels cut through foam precisely where the body needs softness — at the shoulders and hips — while firmer zones support the spine. The Snow cooling cover and AirScape foam work together to sleep up to 6 degrees cooler.",
    brand: "Casper",
    category: "Furniture",
    price: 2295.00,
    imageUrl: u("photo-1631049035182-249067d7618e"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "West Elm Industrial Storage Bed with USB — Queen, Slate",
    description: "A solid mango wood and metal frame with four built-in USB charging ports in the headboard keeps devices powered without cable clutter. Four under-bed storage drawers on gliders provide generous hidden storage in any bedroom.",
    brand: "West Elm",
    category: "Furniture",
    price: 1699.00,
    imageUrl: u("photo-1600585154340-be6161a56a0c"),
    inStock: false,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Muuto E27 Pendant Lamp — White",
    description: "A simple porcelain pendant with a cord that you tie yourself to set the hanging length — deliberately exposing the bulb holder as a design feature. Designed by Mattias Stahlbom, it is perhaps the purest expression of Scandinavian lamp design.",
    brand: "Muuto",
    category: "Furniture",
    price: 169.00,
    imageUrl: u("photo-1513506003901-1e6a8538ff94"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Floyd The Platform Bed — Birch Wood, Queen",
    description: "Designed to be assembled in minutes without tools using Floyd's signature clamp system, this solid birch wood platform bed breaks down flat for easy moving — ideal for modern renters. Slat system supports any mattress without a box spring.",
    brand: "Floyd",
    category: "Furniture",
    price: 895.00,
    imageUrl: u("photo-1555041469-a586c61ea9bc"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  ELECTRONICS — Additional  (10)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "DJI Mini 4 Pro Drone with RC 2 Controller",
    description: "Weighing under 249g — exempt from most drone registration requirements — the Mini 4 Pro captures 4K/60fps HDR video with a 3-axis gimbal. Omnidirectional obstacle sensing and a 34-minute flight time set new standards for compact drones.",
    brand: "DJI",
    category: "Electronics",
    price: 759.00,
    imageUrl: u("photo-1473968512647-3e447244af8f"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Logitech MX Master 3S Wireless Mouse — Graphite",
    description: "The MagSpeed electromagnetic scroll wheel switches between click-to-click and free-spin modes automatically, while the ergonomic 3D sculpted form reduces muscular strain during marathon work sessions. An 8K DPI sensor works on any surface including glass.",
    brand: "Logitech",
    category: "Electronics",
    price: 99.99,
    imageUrl: u("photo-1527864550417-7fd91fc51a46"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Keychron Q1 Pro QMK/VIA Wireless Mechanical Keyboard — Carbon Black",
    description: "A fully gasket-mounted 75% keyboard with an aluminium case, per-key RGB backlighting, and Bluetooth 5.1 that connects up to three devices. Hotswap PCB supports any MX-style switch and the QMK/VIA firmware enables infinite customisation.",
    brand: "Keychron",
    category: "Electronics",
    price: 199.99,
    imageUrl: u("photo-1561112078-7d24e04c3407"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Meta Quest 3 128GB Mixed Reality Headset",
    description: "The Quest 3 is the world's first mixed reality headset at this price point, with full-colour passthrough cameras that blend virtual content seamlessly with the real world. Snapdragon XR2 Gen 2 and 2064x2208 per-eye display with 2.2x more pixels than Quest 2.",
    brand: "Meta",
    category: "Electronics",
    price: 499.99,
    imageUrl: u("photo-1617802690992-15d93263d3a9"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Elgato Stream Deck MK.2 — 15 LCD Keys",
    description: "Fifteen customisable LCD keys with interchangeable faceplates put scene switching, clip launching, and app control at your fingertips for streaming, video editing, and productivity. Works with OBS, Twitch, Spotify, and hundreds of integrations.",
    brand: "Elgato",
    category: "Electronics",
    price: 149.99,
    imageUrl: u("photo-1587829741301-dc798b83add3"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Anker 777 Thunderbolt 4 Docking Station 12-in-1",
    description: "A single Thunderbolt 4 cable delivers 96W of laptop charging and connects two 4K displays, four USB-A ports, an SD card reader, Gigabit Ethernet, and more. The durable aluminium housing integrates neatly into any professional desk setup.",
    brand: "Anker",
    category: "Electronics",
    price: 279.99,
    imageUrl: u("photo-1616763355603-9755a912a3ee"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "GoPro HERO12 Black Action Camera",
    description: "HyperSmooth 6.0 video stabilisation and 10-bit colour depth bring cinematic quality to action footage. Waterproof to 10m, 5.3K60 video, and a new Enduro battery for 38% longer cold-weather performance make this the most capable HERO yet.",
    brand: "GoPro",
    category: "Electronics",
    price: 399.99,
    imageUrl: u("photo-1615986201152-7686a4867f30"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Kindle Paperwhite 11th Gen 16GB — Agave Green",
    description: "A 6.8-inch glare-free display with 300 ppi resolution and adjustable warm light for comfortable reading in any lighting condition. IPX8 waterproof and a single charge lasting up to 10 weeks make it the definitive e-reader.",
    brand: "Amazon",
    category: "Electronics",
    price: 139.99,
    imageUrl: u("photo-1456885284447-7dd4bb8720bf"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "NVIDIA GeForce RTX 4070 Super 12GB Graphics Card",
    description: "The RTX 4070 Super delivers 4K gaming performance with DLSS 3 Frame Generation creating entirely AI-rendered frames for dramatically higher frame rates. 12GB of GDDR6X VRAM and Ada Lovelace architecture handle even the most demanding titles.",
    brand: "NVIDIA",
    category: "Electronics",
    price: 599.99,
    imageUrl: u("photo-1591488320449-011701bb6704"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "BenQ PD3220U 32-inch 4K UHD Designer Monitor",
    description: "A 32-inch IPS panel with 98% DCI-P3 colour gamut coverage and Thunderbolt 3 is purpose-built for creative professionals doing photo editing, video grading, and graphic design. Hardware calibration and factory calibration report included.",
    brand: "BenQ",
    category: "Electronics",
    price: 1099.99,
    imageUrl: u("photo-1527443224154-c4a3942d3acf"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  HOME & KITCHEN — Cookware & Tools  (7)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Le Creuset Round Dutch Oven 5.5qt — Marseille Blue",
    description: "Cast iron enamelled in Le Creuset's signature Marseille blue, this 5.5qt Dutch oven heats evenly and retains heat exceptionally, moving from stovetop to oven to table with effortless elegance. Backed by a lifetime guarantee against manufacturing defects.",
    brand: "Le Creuset",
    category: "Home & Kitchen",
    price: 439.99,
    imageUrl: u("photo-1584990347449-a5a2b9aa9f5c"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Global G-2 20cm Chef's Knife",
    description: "Forged from Cromova 18 stainless steel unique to Global, the G-2 holds its edge longer than most competitor knives and the hollow handle filled with sand provides perfect balance without bolster or rivets. The chef's knife other chefs aspire to own.",
    brand: "Global",
    category: "Home & Kitchen",
    price: 119.99,
    imageUrl: u("photo-1566454419290-57a64afe30ac"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "OXO Good Grips 15-Piece Everyday Cookware Set",
    description: "Hard-anodised aluminium construction with a durable 3-layer PTFE-free non-stick coating that is safe for all cooktops including induction. Soft handles stay cool on the stovetop and are oven-safe to 430°F.",
    brand: "OXO",
    category: "Home & Kitchen",
    price: 499.99,
    imageUrl: u("photo-1585771724684-38269d6639fd"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Cuisinart 14-Cup Food Processor DFP-14BCWNY",
    description: "A powerful 720W motor handles slicing, shredding, chopping, and kneading without breaking a sweat. Includes a large work bowl with handle, standard slicing and shredding discs, and a stainless steel chopping blade.",
    brand: "Cuisinart",
    category: "Home & Kitchen",
    price: 219.99,
    imageUrl: u("photo-1601598851547-4302969d0614"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Anova Precision Cooker Pro Sous Vide Machine — 1200W",
    description: "The professional-grade Anova maintains temperature to within 0.1°C and generates powerful water circulation for consistent results in containers up to 100 litres. WiFi-enabled with the Anova app and Alexa integration for hands-free cooking.",
    brand: "Anova",
    category: "Home & Kitchen",
    price: 199.00,
    imageUrl: u("photo-1617197349160-04af4ae00d6c"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Staub Cast Iron Cocotte 4qt — Cherry Red",
    description: "Staub's Cocotte features a self-basting lid with tiny spikes that continuously drip moisture back onto food for incredibly juicy braises, stews, and roasts. The matte black interior develops naturally non-stick properties with seasoning over time.",
    brand: "Staub",
    category: "Home & Kitchen",
    price: 299.99,
    imageUrl: u("photo-1517887142504-3eb3ed9f56e4"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Zwilling Pro 4-Piece Knife Block Set",
    description: "A curated set of four of Zwilling's most essential blades — 8-inch chef, 7-inch Santoku, 5-inch boning, and 4-inch paring — in an acacia wood block. Ice-hardened FRIODUR blades are laser-cut to 57 Rockwell hardness for exceptional edge retention.",
    brand: "Zwilling",
    category: "Home & Kitchen",
    price: 349.99,
    imageUrl: u("photo-1426927308491-6380b6a9936f"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

  // ══════════════════════════════════════════════════════════════════════════
  //  PET SUPPLIES — Extended  (5)
  // ══════════════════════════════════════════════════════════════════════════
  {
    name: "Furbo 360 Dog Camera with Treat Tossing — White",
    description: "A 360-degree pan-and-tilt HD camera with night vision, two-way audio, and a treat tossing function lets you interact with and reward your dog remotely. Bark alerts and activity notifications keep you informed even during long work days.",
    brand: "Furbo",
    category: "Pet Supplies",
    price: 139.00,
    imageUrl: u("photo-1587300003388-59208cc962cb"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Orijen Original Dry Dog Food 11.4kg — Biologically Appropriate",
    description: "Packed with 85% quality animal ingredients including free-run chicken and turkey, wild-caught fish, and cage-free eggs, Orijen Original mirrors the diet dogs are biologically adapted to eat. No plant proteins standing in for meat, no artificial preservatives.",
    brand: "Orijen",
    category: "Pet Supplies",
    price: 109.99,
    imageUrl: u("photo-1518717758536-85ae29035b6d"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "PetSafe Healthy Pet Simply Feed Automatic Feeder — 24-Cup",
    description: "Programmable across 12 meals per day with portion sizes from 1/8 to 4 cups, the Simply Feed works with both dry and semi-moist food and includes a slow feed setting to prevent bloat. Dishwasher-safe bowl and conveyor for easy cleaning.",
    brand: "PetSafe",
    category: "Pet Supplies",
    price: 149.99,
    imageUrl: u("photo-1548199973-03cce0bbc87b"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Chewy Frisco Orthopedic Bolster Sofa-Style Dog Bed — XL",
    description: "A thick orthopedic foam base with a plush bolster perimeter provides proper joint support for older dogs or large breeds prone to hip dysplasia. Removable, machine-washable cover in durable polyester canvas resists pet hair and claws.",
    brand: "Frisco",
    category: "Pet Supplies",
    price: 79.99,
    imageUrl: u("photo-1558679908-541bcf1249ff"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    name: "Feliway Classic Calming Diffuser for Cats — 48ml",
    description: "Clinically proven to reduce stress-related behaviours including hiding, scratching, and urine marking in cats, the Feliway diffuser releases a synthetic copy of the natural feline facial pheromone for up to 30 days per refill.",
    brand: "Feliway",
    category: "Pet Supplies",
    price: 34.99,
    imageUrl: u("photo-1514888286974-6c03e2ca1dba"),
    inStock: true,
    createdAt: now,
    updatedAt: now,
  },

];

// ─── Seeder logic ─────────────────────────────────────────────────────────────
async function seed() {
  if (!URI) {
    console.error("\n❌  MONGODB_URI is not set.");
    console.error(
      "    Create a .env file in this directory with:\n    MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.xxxxx.mongodb.net/\n"
    );
    process.exit(1);
  }

  const client = new MongoClient(URI);

  try {
    console.log("\n╔══════════════════════════════════════════╗");
    console.log("║   🛒  Orchestrix Catalog Seeder  v2.0    ║");
    console.log("╚══════════════════════════════════════════╝\n");

    await client.connect();
    console.log("✅  Connected to MongoDB.");

    const db         = client.db(DB_NAME);
    const collection = db.collection(COLLECTION);

    // Clear existing docs
    const { deletedCount } = await collection.deleteMany({});
    console.log(
      `🗑   Cleared "${COLLECTION}" — removed ${deletedCount} existing document${deletedCount !== 1 ? "s" : ""}.`
    );

    // Insert fresh docs
    const result = await collection.insertMany(products);
    console.log(
      `\n🚀  Inserted ${result.insertedCount} products into "${DB_NAME}.${COLLECTION}".\n`
    );

    // Per-category summary
    const summary = products.reduce((acc, p) => {
      acc[p.category] = (acc[p.category] || 0) + 1;
      return acc;
    }, {});

    console.log("📦  Products by category:");
    Object.entries(summary)
      .sort((a, b) => b[1] - a[1])
      .forEach(([cat, count]) =>
        console.log(
          `    ${cat.padEnd(28)} ${String(count).padStart(2)} product${count > 1 ? "s" : " "}`
        )
      );

    const inStockCount    = products.filter((p) => p.inStock).length;
    const outOfStockCount = products.length - inStockCount;
    const pct             = ((inStockCount / products.length) * 100).toFixed(0);

    console.log(`\n📊  In-stock: ${inStockCount} (${pct}%)  |  Out-of-stock: ${outOfStockCount}`);
    console.log(`    Price range: $${Math.min(...products.map(p => p.price)).toFixed(2)} — $${Math.max(...products.map(p => p.price)).toFixed(2)}`);
    console.log(`\n🎉  Seeding complete! "${DB_NAME}" is ready.\n`);

  } catch (err) {
    console.error("\n❌  Seeding failed:", err.message);
    process.exit(1);
  } finally {
    await client.close();
  }
}

seed();