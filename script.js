const uploadSection = document.getElementById('uploadSection');
const uploadBtn = document.getElementById('uploadBtn');
const fileInput = document.getElementById('fileInput');
const loader = document.getElementById('loader');
const resultSection = document.getElementById('resultSection');
const imagePreview = document.getElementById('imagePreview');
const changeImageBtn = document.getElementById('changeImageBtn');
const colorGrid = document.getElementById('colorGrid');
const colorCount = document.getElementById('colorCount');
const regenerateBtn = document.getElementById('regenerateBtn');
const exportCSSBtn = document.getElementById('exportCSSBtn');
const exportJSONBtn = document.getElementById('exportJSONBtn');
const copyAllBtn = document.getElementById('copyAllBtn');
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toastMessage');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

let currentImage = null;
let currentColors = [];

// Event listeners
uploadBtn.addEventListener('click', () => fileInput.click());
changeImageBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', handleFileSelect);
uploadSection.addEventListener('click', (e) => {
    if (e.target !== uploadBtn) fileInput.click();
});

// Drag and drop
['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    uploadSection.addEventListener(eventName, preventDefaults, false);
});

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

uploadSection.addEventListener('dragover', () => {
    uploadSection.classList.add('drag-over');
});

uploadSection.addEventListener('dragleave', () => {
    uploadSection.classList.remove('drag-over');
});

uploadSection.addEventListener('drop', (e) => {
    uploadSection.classList.remove('drag-over');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
    handleFile(files[0]);
    }
});

colorCount.addEventListener('change', () => {
    if (currentImage) {
    extractColors(currentImage);
    }
});

regenerateBtn.addEventListener('click', () => {
    if (currentImage) {
    extractColors(currentImage);
    }
});

exportCSSBtn.addEventListener('click', exportAsCSS);
exportJSONBtn.addEventListener('click', exportAsJSON);
copyAllBtn.addEventListener('click', copyAllColors);

function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) {
    handleFile(file);
    }
    fileInput.value = '';
}

function handleFile(file) {
    if (!file.type.startsWith('image/')) {
    showToast('Please select an image file');
    return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
        currentImage = img;
        processImage(img);
    };
    img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function processImage(img) {
    uploadSection.style.display = 'none';
    loader.classList.add('show');
    resultSection.classList.remove('show');

    // Display image
    imagePreview.innerHTML = `<img src="${img.src}" alt="Uploaded image">`;

    // Extract colors after a brief delay for smooth UX
    setTimeout(() => {
    extractColors(img);
    }, 300);
}

function extractColors(img) {
    // Draw image to canvas
    const maxSize = 400;
    let width = img.width;
    let height = img.height;

    if (width > height) {
    if (width > maxSize) {
        height *= maxSize / width;
        width = maxSize;
    }
    } else {
    if (height > maxSize) {
        width *= maxSize / height;
        height = maxSize;
    }
    }

    canvas.width = width;
    canvas.height = height;
    ctx.drawImage(img, 0, 0, width, height);

    // Get image data
    const imageData = ctx.getImageData(0, 0, width, height);
    const pixels = imageData.data;

    // Extract dominant colors using k-means clustering
    const numColors = parseInt(colorCount.value);
    const colors = quantizeColors(pixels, numColors);

    currentColors = colors;
    displayColors(colors);

    loader.classList.remove('show');
    resultSection.classList.add('show');
}

function quantizeColors(pixels, k) {
    // Sample pixels for performance (every 10th pixel)
    const samples = [];
    for (let i = 0; i < pixels.length; i += 40) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const a = pixels[i + 3];
    
    // Skip transparent pixels
    if (a < 125) continue;
    
    samples.push([r, g, b]);
    }

    // Initialize centroids randomly
    let centroids = [];
    for (let i = 0; i < k; i++) {
    const randomIndex = Math.floor(Math.random() * samples.length);
    centroids.push([...samples[randomIndex]]);
    }

    // K-means iterations
    for (let iter = 0; iter < 10; iter++) {
    const clusters = Array(k).fill(null).map(() => []);

    // Assign pixels to nearest centroid
    for (const pixel of samples) {
        let minDist = Infinity;
        let closestCentroid = 0;

        for (let i = 0; i < k; i++) {
        const dist = colorDistance(pixel, centroids[i]);
        if (dist < minDist) {
            minDist = dist;
            closestCentroid = i;
        }
        }

        clusters[closestCentroid].push(pixel);
    }

    // Update centroids
    for (let i = 0; i < k; i++) {
        if (clusters[i].length > 0) {
        const avgR = clusters[i].reduce((sum, p) => sum + p[0], 0) / clusters[i].length;
        const avgG = clusters[i].reduce((sum, p) => sum + p[1], 0) / clusters[i].length;
        const avgB = clusters[i].reduce((sum, p) => sum + p[2], 0) / clusters[i].length;
        centroids[i] = [Math.round(avgR), Math.round(avgG), Math.round(avgB)];
        }
    }
    }

    // Sort by color popularity (cluster size)
    const clusterSizes = [];
    for (let i = 0; i < k; i++) {
    const cluster = samples.filter(pixel => {
        let minDist = Infinity;
        let closestIdx = 0;
        for (let j = 0; j < k; j++) {
        const dist = colorDistance(pixel, centroids[j]);
        if (dist < minDist) {
            minDist = dist;
            closestIdx = j;
        }
        }
        return closestIdx === i;
    });
    clusterSizes.push(cluster.length);
    }

    // Sort centroids by cluster size
    const sortedCentroids = centroids
    .map((color, idx) => ({ color, size: clusterSizes[idx] }))
    .sort((a, b) => b.size - a.size)
    .map(item => item.color);

    return sortedCentroids;
}

function colorDistance(c1, c2) {
    return Math.sqrt(
    Math.pow(c1[0] - c2[0], 2) +
    Math.pow(c1[1] - c2[1], 2) +
    Math.pow(c1[2] - c2[2], 2)
    );
}

function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => {
    const hex = x.toString(16);
    return hex.length === 1 ? '0' + hex : hex;
    }).join('');
}

function displayColors(colors) {
    colorGrid.innerHTML = colors.map((color, index) => {
    const hex = rgbToHex(color[0], color[1], color[2]);
    const rgb = `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
    
    return `
        <div class="color-card" onclick="copyColor('${hex}', ${index})">
        <div class="color-swatch" style="background-color: ${rgb};"></div>
        <div class="color-info">
            <div class="color-hex">${hex.toUpperCase()}</div>
            <div class="color-rgb">${rgb}</div>
            <button class="copy-btn" id="copyBtn${index}">
            <i class="fas fa-copy"></i> Copy HEX
            </button>
        </div>
        </div>
    `;
    }).join('');
}

function copyColor(hex, index) {
    navigator.clipboard.writeText(hex).then(() => {
    const btn = document.getElementById(`copyBtn${index}`);
    const originalHTML = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-check"></i> Copied!';
    btn.classList.add('copied');
    
    setTimeout(() => {
        btn.innerHTML = originalHTML;
        btn.classList.remove('copied');
    }, 2000);
    
    showToast(`Copied ${hex}`);
    });
}

function exportAsCSS() {
    const css = `:root {\n${currentColors.map((color, i) => {
    const hex = rgbToHex(color[0], color[1], color[2]);
    return `  --color-${i + 1}: ${hex};`;
    }).join('\n')}\n}`;

    downloadFile('palette.css', css);
    showToast('CSS file downloaded');
}

function exportAsJSON() {
    const json = {
    colors: currentColors.map((color, i) => ({
        name: `color-${i + 1}`,
        hex: rgbToHex(color[0], color[1], color[2]),
        rgb: {
        r: color[0],
        g: color[1],
        b: color[2]
        }
    }))
    };

    downloadFile('palette.json', JSON.stringify(json, null, 2));
    showToast('JSON file downloaded');
}

function copyAllColors() {
    const hexColors = currentColors.map(color => 
    rgbToHex(color[0], color[1], color[2])
    ).join('\n');

    navigator.clipboard.writeText(hexColors).then(() => {
    showToast(`Copied ${currentColors.length} colors`);
    });
}

function downloadFile(filename, content) {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function showToast(message) {
    toastMessage.textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
    toast.classList.remove('show');
    }, 3000);
}