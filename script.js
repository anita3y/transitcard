const URL = "./my_model/";

let model, webcam, maxPredictions;
let isInitialized = false;

// Card configurations
// The keys should roughly match the lowercase substrings of your model's class names
const transitData = {
    "metrocard": {
        img: "assets/metrocard.png",
        theme: "metrocard",
        title: "Old Metrocard",
        message: "Welcome to NEW YORK!"
    },
    "omny": {
        img: "assets/omny.png",
        theme: "omny",
        title: "OMNY Card",
        message: "Welcome to NEW YORK!"
    },
    "tap": {
        img: "assets/latap.png",
        theme: "latap",
        title: "LA TAP Card",
        message: "Welcome to LOS ANGELES!"
    }
};

async function init() {
    if (isInitialized) return;
    
    const btn = document.getElementById("start-btn");
    btn.innerText = "Initializing...";
    btn.disabled = true;

    try {
        const modelURL = URL + "model.json";
        const metadataURL = URL + "metadata.json";

        model = await tmImage.load(modelURL, metadataURL);
        maxPredictions = model.getTotalClasses();

        const flip = true; 
        webcam = new tmImage.Webcam(400, 400, flip); 
        await webcam.setup(); 
        await webcam.play();
        window.requestAnimationFrame(loop);

        document.getElementById('placeholder').style.display = 'none';
        document.getElementById("webcam-container").appendChild(webcam.canvas);

        btn.innerText = "Scanner Active";
        isInitialized = true;
    } catch (e) {
        console.error("Initialization Failed:", e);
        btn.innerText = "Failed - Check Model";
    }
}

async function loop() {
    webcam.update(); 
    await predict();
    window.requestAnimationFrame(loop);
}

// Track previous state to avoid UI jitter
let currentActiveTheme = null;

async function predict() {
    const prediction = await model.predict(webcam.canvas);
    
    let maxVal = 0;
    let maxClass = "";
    let debugHTML = "<div style='margin-bottom:8px; color:#fff;'>Model Output:</div>";

    // Find the highest confidence prediction and build debug strings
    for(let i=0; i<maxPredictions; i++) {
        let prob = prediction[i].probability;
        debugHTML += `<div>${prediction[i].className}: ${(prob * 100).toFixed(1)}%</div>`;
        if(prob > maxVal) {
            maxVal = prob;
            maxClass = prediction[i].className.toLowerCase();
        }
    }
    
    // Inject debug variables ABSOLUTELY over the screen so it's always fully visible
    const labelUI = document.getElementById("label-container");
    labelUI.style.cssText = "display: block; position: absolute; top: 20px; left: 20px; z-index: 9999; background: rgba(0,0,0,0.85); padding: 1.5rem; border-radius: 12px; font-family: monospace; color: #4ade80; border: 1px solid #333;";
    labelUI.innerHTML = debugHTML;

    const ticketPanel = document.getElementById("ticket-panel");
    const ticketIcon = document.querySelector(".ticket-icon");
    const ticketImage = document.getElementById("ticket-image");
    const ticketTitle = document.getElementById("ticket-title");
    const ticketMessage = document.getElementById("ticket-message");

    let detectedKey = null;
    let requiredThreshold = 0.50; // Default base threshold
    
    // Comprehensive mapping to capture multiple spelling choices and defaults.
    // ABSOLUTELY DO NOT match .includes("la") or .includes("class") to prevent substring bleeding!
    if (maxClass.includes("metrocard") || maxClass.includes("old") || maxClass.includes("new york") || maxClass.includes("ny ") || maxClass.includes("yellow") || maxClass === "class 1" || maxClass === "class 0" || maxClass === "class 5") {
        detectedKey = "metrocard";
        requiredThreshold = 0.40; // Extremely lenient for MetroCard
    } else if (maxClass.includes("omny") || maxClass.includes("omni") || maxClass.includes("black") || maxClass === "class 2" || maxClass === "class 4") {
        detectedKey = "omny";
        requiredThreshold = 0.40; // Extremely lenient for OMNY Card
    } else if (maxClass.includes("tap") || maxClass.includes("los angeles") || maxClass.includes("blue") || maxClass === "class 3") {
        detectedKey = "tap";
        requiredThreshold = 0.90; // VERY strict check for the glitchy LA TAP card
    }

    // Only trigger UI visually if it passes the specific card's threshold
    if (detectedKey && maxVal > requiredThreshold) {
        const data = transitData[detectedKey];
        if (currentActiveTheme !== data.theme) {
            // Apply theme
            ticketPanel.className = `ticket ${data.theme}`;
            
            // Show Image
            ticketImage.src = data.img;
            ticketImage.style.display = 'block';
            ticketIcon.style.display = 'none';

            // Update text
            ticketTitle.innerText = `This is the ${data.title}.`;
            ticketMessage.innerText = data.message;

            currentActiveTheme = data.theme;
        }
        return; // We have a positive detection, we can break out
    }

    // Default Fallback (No high-confidence card detected)
    if (currentActiveTheme !== "default") {
        ticketPanel.className = "ticket default";
        ticketImage.style.display = 'none';
        ticketIcon.style.display = 'block';
        ticketTitle.innerText = "Awaiting Card.";
        ticketMessage.innerText = "Please present a valid transit card.";
        currentActiveTheme = "default";
    }
}
