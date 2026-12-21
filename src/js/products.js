// CommerceFlow Products Database and Query Engine
(function() {
  // Categories and Brands definition
  const CATEGORIES = ["Audio", "Mobile", "Wearables", "Laptops", "Accessories"];
  const BRANDS = ["Apple", "Sony", "Samsung", "Bose", "Logitech", "Dell", "Anker", "Lenovo"];
  const CATEGORY_LABELS = {
    "Audio": "Audio",
    "Mobile": "Teléfonos",
    "Wearables": "Tecnología vestible",
    "Laptops": "Portátiles",
    "Accessories": "Accesorios"
  };

  // Generador pseudoaleatorio con semilla fija: el catálogo (IDs, títulos,
  // precios, stock y reseñas) es estable entre recargas y coincide con el
  // catálogo de respaldo que usa OLLAMA ANDRÉS en el backend.
  function createSeededRandom(seed) {
    let state = seed >>> 0;
    return function() {
      state += 0x6D2B79F5;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const random = createSeededRandom(20240618);

  // Helper to generate reviews
  function generateReviews(productId, rating) {
    const reviewers = ["Alex M.", "Sarah T.", "David K.", "Emma W.", "Michael P.", "Sophia L.", "James R.", "Olivia B."];
    const comments = {
      5: ["¡Producto absolutamente increíble! Superó mis expectativas.", "Excelente calidad de construcción y rendimiento. Vale cada centavo.", "¡Muy recomendado! Atención al cliente perfecta y envío rápido.", "¡La mejor compra que he hecho este año! Impecable."],
      4: ["Muy buen producto, funciona como se anuncia. Volveré a comprar.", "Rendimiento sólido, aunque aún hay margen para pequeñas mejoras.", "Gran relación calidad-precio. Especificaciones decentes.", "Satisfecho con la compra. Buena batería y diseño."],
      3: ["Calidad promedio. Funciona bien, pero nada especial.", "Está aceptable. Un poco caro para las funciones que ofrece.", "Rendimiento mediocre. Tuvo algunos errores menores al principio.", "Cumple su función, pero la calidad de construcción podría mejorar."],
      2: ["Decepcionante. Dejó de funcionar después de una semana.", "No vale el precio. Las funciones son muy limitadas.", "Mala autonomía y respuesta muy lenta.", "No lo recomendaría. Existen mejores alternativas a este precio."]
    };
    
    const count = Math.floor(random() * 4) + 2; // 2 to 5 reviews
    const reviews = [];
    
    for (let i = 0; i < count; i++) {
      const r_rating = Math.max(1, Math.min(5, Math.floor(rating) + (random() > 0.5 ? 0 : -1)));
      const reviewer = reviewers[Math.floor(random() * reviewers.length)];
      const list = comments[r_rating] || comments[4];
      const comment = list[Math.floor(random() * list.length)];
      const date = new Date();
      date.setDate(date.getDate() - Math.floor(random() * 90)); // up to 90 days ago
      
      reviews.push({
        author: reviewer,
        rating: r_rating,
        date: date.toISOString().split('T')[0],
        comment: comment
      });
    }
    return reviews;
  }

  // Base raw products templates to expand to 120 items
  const baseProducts = [
    // AUDIO
    { name: "Audífonos inalámbricos WH-1000XM5", category: "Audio", brand: "Sony", price: 348, oldPrice: 399, rating: 4.8, stock: 15, image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=60", specs: { "Tipo": "Supraaurales", "Conexión": "Bluetooth 5.2", "Duración de batería": "30 horas", "Cancelación de ruido": "ANC líder del sector" } },
    { name: "AirPods Pro (2.ª generación)", category: "Audio", brand: "Apple", price: 229, oldPrice: 249, rating: 4.7, stock: 24, image: "https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?w=500&auto=format&fit=crop&q=60", specs: { "Tipo": "Intraurales", "Conexión": "Bluetooth 5.3", "Duración de batería": "6 horas (24 con estuche)", "Resistencia al agua": "IPX4" } },
    { name: "Audífonos QuietComfort Ultra", category: "Audio", brand: "Bose", price: 379, oldPrice: 429, rating: 4.6, stock: 12, image: "https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=500&auto=format&fit=crop&q=60", specs: { "Tipo": "Supraaurales", "Conexión": "Bluetooth 5.3", "Duración de batería": "24 horas", "Cancelación de ruido": "ANC CustomTune" } },
    { name: "Bocina Bluetooth SoundLink Flex", category: "Audio", brand: "Bose", price: 129, oldPrice: 149, rating: 4.5, stock: 18, image: "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=500&auto=format&fit=crop&q=60", specs: { "Tipo": "Bocina portátil", "Conexión": "Bluetooth 4.2", "Duración de batería": "12 horas", "Resistencia al agua": "Impermeable IP67" } },
    { name: "LinkBuds S True Wireless", category: "Audio", brand: "Sony", price: 148, oldPrice: 199, rating: 4.3, stock: 30, image: "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=500&auto=format&fit=crop&q=60", specs: { "Tipo": "Intraurales", "Conexión": "Bluetooth 5.2", "Duración de batería": "6 horas", "Peso": "4.8 g por audífono" } },
    { name: "Soundcore Liberty 4 NC", category: "Audio", brand: "Anker", price: 79, oldPrice: 99, rating: 4.4, stock: 45, image: "https://images.unsplash.com/photo-1583394838336-acd977736f90?w=500&auto=format&fit=crop&q=60", specs: { "Tipo": "Intraurales", "Conexión": "Bluetooth 5.3", "Duración de batería": "10 horas", "Cancelación de ruido": "Reducción ANC del 98.5%" } },

    // MOBILE
    { name: "iPhone 15 Pro Max", category: "Mobile", brand: "Apple", price: 1199, oldPrice: 1299, rating: 4.9, stock: 8, image: "https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?w=500&auto=format&fit=crop&q=60", specs: { "Pantalla": "Super Retina XDR de 6.7 pulgadas", "Procesador": "Chip A17 Pro", "Almacenamiento": "256 GB", "Cámara": "Principal de 48 MP | Teleobjetivo 5x" } },
    { name: "Galaxy S24 Ultra", category: "Mobile", brand: "Samsung", price: 1299, oldPrice: 1399, rating: 4.8, stock: 10, image: "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=500&auto=format&fit=crop&q=60", specs: { "Pantalla": "Dynamic AMOLED 2X de 6.8 pulgadas", "Procesador": "Snapdragon 8 Gen 3", "Almacenamiento": "512 GB", "Lápiz óptico": "S-Pen incluido" } },
    { name: "iPhone 15", category: "Mobile", brand: "Apple", price: 799, oldPrice: 849, rating: 4.5, stock: 14, image: "https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=500&auto=format&fit=crop&q=60", specs: { "Pantalla": "Super Retina XDR de 6.1 pulgadas", "Procesador": "Chip A16 Bionic", "Almacenamiento": "128 GB", "Cámara": "Doble de 48 MP" } },
    { name: "Galaxy A54 5G", category: "Mobile", brand: "Samsung", price: 349, oldPrice: 449, rating: 4.2, stock: 22, image: "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=500&auto=format&fit=crop&q=60", specs: { "Pantalla": "Super AMOLED de 6.4 pulgadas", "Procesador": "Exynos 1380", "Almacenamiento": "128 GB", "Batería": "5000 mAh" } },
    
    // WEARABLES
    { name: "Apple Watch Series 9", category: "Wearables", brand: "Apple", price: 399, oldPrice: 429, rating: 4.7, stock: 16, image: "https://images.unsplash.com/photo-1542496658-e33a6d0d50f6?w=500&auto=format&fit=crop&q=60", specs: { "Pantalla": "Retina siempre activa", "Sensores": "ECG | Oxígeno en sangre", "Duración de batería": "18 horas", "Resistencia al agua": "Resistente al agua hasta 50 m" } },
    { name: "Galaxy Watch 6 Classic", category: "Wearables", brand: "Samsung", price: 329, oldPrice: 399, rating: 4.5, stock: 20, image: "https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=500&auto=format&fit=crop&q=60", specs: { "Pantalla": "Super AMOLED de 1.5 pulgadas", "Sensores": "Análisis corporal BIA | Sueño", "Bisel": "Bisel giratorio", "Sistema operativo": "Wear OS con tecnología de Samsung" } },
    { name: "Apple Watch Ultra 2", category: "Wearables", brand: "Apple", price: 799, oldPrice: 849, rating: 4.9, stock: 5, image: "https://images.unsplash.com/photo-1517502884422-41eaaced0168?w=500&auto=format&fit=crop&q=60", specs: { "Pantalla": "3000 nits siempre activa", "Caja": "Titanio de 49 mm", "Duración de batería": "Hasta 36 horas", "GPS": "Doble frecuencia de precisión" } },
    
    // LAPTOPS
    { name: "MacBook Air 13 M3", category: "Laptops", brand: "Apple", price: 1099, oldPrice: 1199, rating: 4.8, stock: 9, image: "https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?w=500&auto=format&fit=crop&q=60", specs: { "CPU": "Chip Apple M3", "RAM": "8 GB unificada", "Almacenamiento": "SSD de 256 GB", "Peso": "2.7 lb" } },
    { name: "Dell XPS 15", category: "Laptops", brand: "Dell", price: 1699, oldPrice: 1999, rating: 4.6, stock: 6, image: "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?w=500&auto=format&fit=crop&q=60", specs: { "CPU": "Intel Core i7-13700H", "RAM": "16 GB DDR5", "Almacenamiento": "SSD de 512 GB", "Pantalla": "FHD+ de 15.6 pulgadas" } },
    { name: "Lenovo ThinkPad X1 Carbon Gen 11", category: "Laptops", brand: "Lenovo", price: 1499, oldPrice: 1799, rating: 4.5, stock: 11, image: "https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=500&auto=format&fit=crop&q=60", specs: { "CPU": "Intel Core i7-1365U vPro", "RAM": "16 GB LPDDR5", "Almacenamiento": "SSD PCIe Gen 4 de 1 TB", "Peso": "2.48 lb" } },
    { name: "IdeaPad Slim 3", category: "Laptops", brand: "Lenovo", price: 449, oldPrice: 599, rating: 4.1, stock: 17, image: "https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=500&auto=format&fit=crop&q=60", specs: { "CPU": "Intel Core i3-1215U", "RAM": "8 GB LPDDR5", "Almacenamiento": "SSD de 256 GB", "Pantalla": "Pantalla táctil de 15.6 pulgadas" } },
    
    // ACCESSORIES
    { name: "Mouse inalámbrico MX Master 3S", category: "Accessories", brand: "Logitech", price: 99, oldPrice: 109, rating: 4.8, stock: 35, image: "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=500&auto=format&fit=crop&q=60", specs: { "Sensor": "8K DPI Darkfield", "Botones": "7 programables", "Desplazamiento": "Electromagnético MagSpeed", "Batería": "Hasta 70 días" } },
    { name: "Teclado MX Keys S", category: "Accessories", brand: "Logitech", price: 109, oldPrice: 119, rating: 4.6, stock: 28, image: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=500&auto=format&fit=crop&q=60", specs: { "Teclas": "Retroiluminación inteligente", "Conexión": "Bluetooth | Logi Bolt", "Distribución": "Tamaño completo", "Multidispositivo": "Hasta 3 dispositivos" } },
    { name: "Batería portátil Anker Prime de 20,000 mAh", category: "Accessories", brand: "Anker", price: 129, oldPrice: 139, rating: 4.7, stock: 50, image: "https://images.unsplash.com/photo-1609592424109-dd9892f1b17c?w=500&auto=format&fit=crop&q=60", specs: { "Capacidad": "20,000 mAh", "Salida": "Total máximo de 200 W", "Puertos": "2x USB-C | 1x USB-A", "Pantalla": "Pantalla digital inteligente" } }
  ];

  // Helper to generate a larger catalog (up to 120 items)
  const products = [];
  let idCounter = 1;

  // Let's populate the database by replicating templates with small variations
  // to create 120 unique products.
  const adjs = ["Premium", "Ultra", "Élite", "Pro", "Clásica", "Esencial", "Avanzada", "Nueva Generación", "Inteligente", "Compacta"];
  const colors = ["Negro mate", "Gris espacial", "Plateado", "Blanco alpino", "Azul marino", "Verde bosque", "Oro rosa"];

  // Push base products first
  baseProducts.forEach(bp => {
    products.push({
      id: idCounter++,
      title: bp.name,
      description: `Experimenta el máximo nivel de diseño tecnológico. El producto ${bp.name} combina utilidad de vanguardia con la artesanía premium de ${bp.brand}. Diseñado para la durabilidad, el rendimiento y la comodidad diaria en diversas tareas.`,
      category: bp.category,
      brand: bp.brand,
      price: bp.price,
      oldPrice: bp.oldPrice,
      rating: bp.rating,
      stock: bp.stock,
      image: bp.image,
      specs: bp.specs,
      reviews: generateReviews(idCounter, bp.rating)
    });
  });

  // Generate additional products dynamically
  while (products.length < 120) {
    const category = CATEGORIES[Math.floor(random() * CATEGORIES.length)];
    const brand = BRANDS[Math.floor(random() * BRANDS.length)];
    const adj = adjs[Math.floor(random() * adjs.length)];
    const color = colors[Math.floor(random() * colors.length)];
    
    let name = "";
    let price = 0;
    let oldPrice = 0;
    let specs = {};
    let image = "";
    
    if (category === "Audio") {
      const types = ["Audífonos", "Bocina inalámbrica", "Barra de sonido", "Diadema gamer", "Audífonos con cancelación de ruido"];
      const type = types[Math.floor(random() * types.length)];
      name = `${brand} ${type} Edición ${adj} (${color})`;
      price = Math.floor(random() * 250) + 49;
      oldPrice = random() > 0.4 ? Math.floor(price * (1 + (random() * 0.3 + 0.1))) : null;
      specs = { "Tipo": type, "Conexión": "Bluetooth 5.3", "Duración de batería": `${Math.floor(random() * 20) + 8} horas`, "Color": color };
      image = "https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=500&auto=format&fit=crop&q=60";
    } else if (category === "Mobile") {
      const types = ["Teléfono inteligente 5G", "Tableta", "Mini tableta", "Teléfono plegable"];
      const type = types[Math.floor(random() * types.length)];
      name = `${brand} ${type} Edición ${adj} - ${color}`;
      price = Math.floor(random() * 900) + 299;
      oldPrice = random() > 0.4 ? Math.floor(price * (1 + (random() * 0.2 + 0.1))) : null;
      specs = { "Pantalla": `${(random() * 4 + 6).toFixed(1)} pulgadas`, "Procesador": "CPU de ocho núcleos", "Almacenamiento": `${random() > 0.5 ? 256 : 128} GB`, "Color": color };
      image = "https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?w=500&auto=format&fit=crop&q=60";
    } else if (category === "Wearables") {
      const types = ["Reloj inteligente deportivo", "Pulsera de actividad", "Banda inteligente", "Reloj de aventura"];
      const type = types[Math.floor(random() * types.length)];
      name = `${brand} ${type} Edición ${adj} (${color})`;
      price = Math.floor(random() * 400) + 99;
      oldPrice = random() > 0.4 ? Math.floor(price * (1 + (random() * 0.2 + 0.1))) : null;
      specs = { "Pantalla": "Pantalla OLED a color", "Sensores": "Frecuencia cardíaca | Seguimiento de actividad", "Duración de batería": `${Math.floor(random() * 7) + 2} días`, "Resistencia al agua": "Resistente al agua hasta 50 m" };
      image = "https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=500&auto=format&fit=crop&q=60";
    } else if (category === "Laptops") {
      const types = ["Laptop ultradelgada", "Estación gamer", "Convertible 2 en 1", "Edición para desarrolladores"];
      const type = types[Math.floor(random() * types.length)];
      name = `${brand} ${type} Edición ${adj} (${color})`;
      price = Math.floor(random() * 1500) + 599;
      oldPrice = random() > 0.4 ? Math.floor(price * (1 + (random() * 0.2 + 0.1))) : null;
      specs = { "CPU": "Procesador de última generación", "RAM": `${random() > 0.5 ? 16 : 8} GB RAM`, "Almacenamiento": `${random() > 0.5 ? 512 : 256} GB SSD`, "Color": color };
      image = "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?w=500&auto=format&fit=crop&q=60";
    } else { // Accessories
      const types = ["Mouse ergonómico", "Teclado mecánico", "Hub múltiple USB-C", "Cargador rápido GaN", "Mochila tecnológica"];
      const type = types[Math.floor(random() * types.length)];
      name = `${brand} ${type} Edición ${adj}`;
      price = Math.floor(random() * 120) + 19;
      oldPrice = random() > 0.4 ? Math.floor(price * (1 + (random() * 0.3 + 0.1))) : null;
      specs = { "Categoría": type, "Conexión": "Plug and Play", "Compatibilidad": "Universal Windows/macOS", "Garantía": "2 años" };
      image = "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=500&auto=format&fit=crop&q=60";
    }
    
    // Choose appropriate image placeholder from Unsplash search patterns
    // to match categories
    const categoryImages = {
      "Audio": [
        "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=60",
        "https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=500&auto=format&fit=crop&q=60",
        "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=500&auto=format&fit=crop&q=60",
        "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=500&auto=format&fit=crop&q=60"
      ],
      "Mobile": [
        "https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?w=500&auto=format&fit=crop&q=60",
        "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=500&auto=format&fit=crop&q=60",
        "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=500&auto=format&fit=crop&q=60"
      ],
      "Wearables": [
        "https://images.unsplash.com/photo-1542496658-e33a6d0d50f6?w=500&auto=format&fit=crop&q=60",
        "https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=500&auto=format&fit=crop&q=60",
        "https://images.unsplash.com/photo-1517502884422-41eaaced0168?w=500&auto=format&fit=crop&q=60"
      ],
      "Laptops": [
        "https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?w=500&auto=format&fit=crop&q=60",
        "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?w=500&auto=format&fit=crop&q=60",
        "https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=500&auto=format&fit=crop&q=60"
      ],
      "Accessories": [
        "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=500&auto=format&fit=crop&q=60",
        "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=500&auto=format&fit=crop&q=60",
        "https://images.unsplash.com/photo-1609592424109-dd9892f1b17c?w=500&auto=format&fit=crop&q=60"
      ]
    };
    
    const catImages = categoryImages[category];
    image = catImages[Math.floor(random() * catImages.length)];
    
    const rating = parseFloat((random() * 1.2 + 3.8).toFixed(1)); // rating between 3.8 and 5.0
    const stock = Math.floor(random() * 45) + 3; // 3 to 48 in stock
    
    products.push({
      id: idCounter++,
      title: name,
      description: `El producto ${name} está diseñado para ofrecer características de vanguardia para las cargas de trabajo modernas. Desarrollado con electrónica robusta y cubiertas de polímero de alta calidad, brinda una utilidad excepcional para cualquier escenario exigente.`,
      category: category,
      brand: brand,
      price: price,
      oldPrice: oldPrice,
      rating: rating,
      stock: stock,
      image: image,
      specs: specs,
      reviews: generateReviews(idCounter, rating)
    });
  }

  // Export DB globally
  window.PRODUCTS_DB = products;
  window.CATEGORIES_DB = CATEGORIES;
  window.BRANDS_DB = BRANDS;
  window.getCategoryLabel = function(category) {
    return CATEGORY_LABELS[category] || category;
  };

  // Search, Filter, Sort Engine
  window.ProductEngine = {
    // Get single product details
    getProductById: function(id) {
      return products.find(p => p.id === parseInt(id));
    },

    // Search and filter catalog items
    queryProducts: function(filters) {
      let result = [...products];

      // 1. Text Search
      if (filters.search && filters.search.trim() !== "") {
        const query = filters.search.toLowerCase().trim();
        result = result.filter(p => 
          p.title.toLowerCase().includes(query) || 
          p.brand.toLowerCase().includes(query) ||
          p.category.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query)
        );
      }

      // 2. Category Filter
      if (filters.category && filters.category !== "All") {
        result = result.filter(p => p.category === filters.category);
      }

      // 3. Brand Filters (Array of brands)
      if (filters.brands && filters.brands.length > 0) {
        result = result.filter(p => filters.brands.includes(p.brand));
      }

      // 4. Rating Filters (Min rating threshold)
      if (filters.minRating) {
        result = result.filter(p => p.rating >= parseFloat(filters.minRating));
      }

      // 5. Price range filter
      if (filters.minPrice) {
        result = result.filter(p => p.price >= parseFloat(filters.minPrice));
      }
      if (filters.maxPrice) {
        result = result.filter(p => p.price <= parseFloat(filters.maxPrice));
      }

      // 6. Availability filter
      if (filters.inStockOnly) {
        result = result.filter(p => p.stock > 0);
      }

      // 7. Sorting
      if (filters.sortBy) {
        switch (filters.sortBy) {
          case "price-asc":
            result.sort((a, b) => a.price - b.price);
            break;
          case "price-desc":
            result.sort((a, b) => b.price - a.price);
            break;
          case "rating":
            result.sort((a, b) => b.rating - a.rating);
            break;
          case "featured":
          default:
            // Just sorting by id or default featured criteria
            result.sort((a, b) => b.rating * b.stock - a.rating * a.stock);
            break;
        }
      }

      return result;
    },

    // Fetch related products (same category, different ID)
    getRelatedProducts: function(productId, limit = 4) {
      const current = this.getProductById(productId);
      if (!current) return [];
      
      return products
        .filter(p => p.category === current.category && p.id !== current.id)
        .slice(0, limit);
    },

    // Save a new product review
    addProductReview: function(productId, review) {
      const p = this.getProductById(productId);
      if (p) {
        p.reviews.unshift({
          author: review.author,
          rating: parseInt(review.rating),
          date: new Date().toISOString().split('T')[0],
          comment: review.comment
        });
        
        // Recalculate average rating
        const total = p.reviews.reduce((sum, r) => sum + r.rating, 0);
        p.rating = parseFloat((total / p.reviews.length).toFixed(1));
        return true;
      }
      return false;
    }
  };

  console.log("Base de productos de CommerceFlow cargada con " + products.length + " productos.");
})();
