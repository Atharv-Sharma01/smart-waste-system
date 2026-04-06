const WASTE_TYPES = ["Plastic", "Paper", "Organic"];

const bins = [
  {
    id: "Bin A1",
    location: "Main Library",
    wasteType: "Plastic",
    fillLevel: 28,
    nirValue: 890,
    status: "Normal",
  },
  {
    id: "Bin A2",
    location: "Science Building",
    wasteType: "Paper",
    fillLevel: 42,
    nirValue: 960,
    status: "Normal",
  },
  {
    id: "Bin B1",
    location: "Student Center",
    wasteType: "Organic",
    fillLevel: 61,
    nirValue: 1040,
    status: "Filling Up",
  },
  {
    id: "Bin B2",
    location: "Engineering Hall",
    wasteType: "Plastic",
    fillLevel: 35,
    nirValue: 910,
    status: "Normal",
  },
];

const REFRESH_INTERVAL_MS = 4500;
const MAX_POINTS = 20;

const binGridEl = document.getElementById("bin-grid");
const avgFillEl = document.getElementById("avg-fill");
const activeBinsEl = document.getElementById("active-bins");
const alertCountEl = document.getElementById("alert-count");
const lastUpdatedEl = document.getElementById("last-updated");
const collectionHintEl = document.getElementById("collection-hint");
const dominantTypeEl = document.getElementById("dominant-type");
const recyclingTipEl = document.getElementById("recycling-tip");
const manualRefreshBtn = document.getElementById("manual-refresh");
const toggleAutoBtn = document.getElementById("toggle-auto");

let autoRefreshEnabled = true;
let intervalId = null;
let trendChart = null;
let distributionChart = null;

const trendLabels = [];
const trendData = [];

const tipsByType = {
  Plastic:
    "Compact PET bottles before disposal to increase container capacity by up to 25%.",
  Paper:
    "Schedule paper pickup before peak class hours to prevent rapid noon overflow.",
  Organic:
    "Organic bins should be emptied earlier in warm weather to reduce odor spikes.",
};

const getRandomIntInclusive = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const getStatusFromFill = (fillLevel) => {
  if (fillLevel >= 80) {
    return "Critical";
  }
  if (fillLevel >= 50) {
    return "Filling Up";
  }
  return "Normal";
};

const getStatusClass = (status) => {
  if (status === "Critical") {
    return {
      pill: "status-pill--critical",
      fill: "bin-fill--critical",
    };
  }
  if (status === "Filling Up") {
    return {
      pill: "status-pill--warning",
      fill: "bin-fill--warning",
    };
  }
  return {
    pill: "status-pill--normal",
    fill: "",
  };
};

const getNirRangeForWasteType = (wasteType) => {
  if (wasteType === "Plastic") {
    return [780, 940];
  }
  if (wasteType === "Paper") {
    return [900, 1060];
  }
  return [1020, 1220];
};

const getFormattedTimestamp = () => {
  const now = new Date();
  return now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

const generateBinData = () => {
  bins.forEach((bin, index) => {
    const drift = getRandomIntInclusive(-7, 15);
    const periodicBoost = index === 2 ? getRandomIntInclusive(0, 7) : 0;
    bin.fillLevel = Math.min(100, Math.max(3, bin.fillLevel + drift + periodicBoost));

    if (Math.random() < 0.18) {
      bin.wasteType = WASTE_TYPES[getRandomIntInclusive(0, WASTE_TYPES.length - 1)];
    }

    const [nirMin, nirMax] = getNirRangeForWasteType(bin.wasteType);
    bin.nirValue = getRandomIntInclusive(nirMin, nirMax);
    bin.status = getStatusFromFill(bin.fillLevel);
  });
};

const renderBinCards = () => {
  if (!binGridEl) {
    return;
  }

  const cardsMarkup = bins
    .map((bin) => {
      const classes = getStatusClass(bin.status);
      return `
        <article class="bin-card" aria-label="${bin.id} status">
          <div class="bin-top">
            <div>
              <h3 class="bin-title">${bin.id}</h3>
              <p class="bin-location"><i class="fas fa-map-marker-alt"></i> ${bin.location}</p>
            </div>
            <span class="status-pill ${classes.pill}">${bin.status}</span>
          </div>

          <div class="bin-mid">
            <div class="bin-tank">
              <div class="bin-fill ${classes.fill}" style="height: ${bin.fillLevel}%"></div>
            </div>
            <div class="fill-info">
              <p class="fill-percent">${bin.fillLevel}%</p>
              <p class="fill-label">Fill Level</p>
            </div>
          </div>

          <div class="sensor-meta">
            <span>NIR: ${bin.nirValue} nm</span>
            <span>Type: ${bin.wasteType}</span>
          </div>
        </article>
      `;
    })
    .join("");

  binGridEl.innerHTML = cardsMarkup;
};

const getWasteCounts = () =>
  bins.reduce(
    (counts, bin) => {
      counts[bin.wasteType] += 1;
      return counts;
    },
    {
      Plastic: 0,
      Paper: 0,
      Organic: 0,
    }
  );

const getCollectionRecommendation = (criticalCount, averageFill) => {
  if (criticalCount >= 2) {
    return "Immediate dispatch in next 30 mins";
  }
  if (criticalCount === 1 || averageFill > 65) {
    return "Pickup recommended within 2 hours";
  }
  if (averageFill > 45) {
    return "Schedule next round at 9:00 AM";
  }
  return "System healthy: next pickup at 4:00 PM";
};

const updateStatsAndInsights = () => {
  const totalFill = bins.reduce((sum, bin) => sum + bin.fillLevel, 0);
  const averageFill = Math.round(totalFill / bins.length);
  const criticalCount = bins.filter((bin) => bin.status === "Critical").length;
  const counts = getWasteCounts();

  const dominantType = Object.keys(counts).reduce((best, type) =>
    counts[type] > counts[best] ? type : best
  );

  if (avgFillEl) {
    avgFillEl.textContent = averageFill.toString();
  }
  if (activeBinsEl) {
    activeBinsEl.textContent = bins.length.toString();
  }
  if (alertCountEl) {
    alertCountEl.textContent = criticalCount.toString();
  }
  if (collectionHintEl) {
    collectionHintEl.textContent = getCollectionRecommendation(criticalCount, averageFill);
  }
  if (dominantTypeEl) {
    dominantTypeEl.textContent = dominantType;
  }
  if (recyclingTipEl) {
    recyclingTipEl.textContent = tipsByType[dominantType];
  }
  if (lastUpdatedEl) {
    lastUpdatedEl.innerHTML = `<i class="far fa-clock"></i> Last updated: ${getFormattedTimestamp()}`;
  }

  return {
    averageFill,
    counts,
  };
};

const pushTrendData = (averageFill) => {
  trendLabels.push(getFormattedTimestamp());
  trendData.push(averageFill);

  if (trendLabels.length > MAX_POINTS) {
    trendLabels.shift();
    trendData.shift();
  }
};

const initializeCharts = () => {
  const lineCanvas = document.getElementById("trend-chart");
  const donutCanvas = document.getElementById("distribution-chart");

  if (lineCanvas && typeof Chart !== "undefined") {
    trendChart = new Chart(lineCanvas, {
      type: "line",
      data: {
        labels: trendLabels,
        datasets: [
          {
            label: "Average Fill %",
            data: trendData,
            borderColor: "#129378",
            backgroundColor: "rgba(18, 147, 120, 0.17)",
            borderWidth: 3,
            pointRadius: 2,
            pointHoverRadius: 4,
            fill: true,
            tension: 0.35,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false,
          },
        },
        scales: {
          y: {
            suggestedMin: 0,
            suggestedMax: 100,
            ticks: {
              callback: (value) => `${value}%`,
            },
            grid: {
              color: "rgba(16, 39, 33, 0.08)",
            },
          },
          x: {
            grid: {
              color: "rgba(16, 39, 33, 0.05)",
            },
          },
        },
      },
    });
  }

  if (donutCanvas && typeof Chart !== "undefined") {
    distributionChart = new Chart(donutCanvas, {
      type: "doughnut",
      data: {
        labels: ["Plastic", "Paper", "Organic"],
        datasets: [
          {
            data: [1, 1, 1],
            backgroundColor: ["#129378", "#de941d", "#558fe7"],
            borderWidth: 0,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "64%",
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              usePointStyle: true,
              pointStyle: "circle",
              boxWidth: 9,
              font: {
                family: "Manrope",
                weight: "700",
              },
            },
          },
        },
      },
    });
  }
};

const updateCharts = (averageFill, counts) => {
  pushTrendData(averageFill);

  if (trendChart) {
    trendChart.data.labels = trendLabels;
    trendChart.data.datasets[0].data = trendData;
    trendChart.update("active");
  }

  if (distributionChart) {
    distributionChart.data.datasets[0].data = [
      counts.Plastic,
      counts.Paper,
      counts.Organic,
    ];
    distributionChart.update();
  }
};

const runRefreshCycle = () => {
  generateBinData();
  renderBinCards();
  const { averageFill, counts } = updateStatsAndInsights();
  updateCharts(averageFill, counts);
};

const startAutoRefresh = () => {
  if (intervalId !== null) {
    return;
  }
  intervalId = setInterval(runRefreshCycle, REFRESH_INTERVAL_MS);
};

const stopAutoRefresh = () => {
  if (intervalId === null) {
    return;
  }
  clearInterval(intervalId);
  intervalId = null;
};

const initDashboard = () => {
  initializeCharts();
  runRefreshCycle();
  startAutoRefresh();

  if (manualRefreshBtn) {
    manualRefreshBtn.addEventListener("click", () => {
      runRefreshCycle();
    });
  }

  if (toggleAutoBtn) {
    toggleAutoBtn.addEventListener("click", () => {
      autoRefreshEnabled = !autoRefreshEnabled;

      if (autoRefreshEnabled) {
        startAutoRefresh();
        toggleAutoBtn.classList.remove("btn--danger");
        toggleAutoBtn.classList.add("btn--primary");
        toggleAutoBtn.innerHTML = '<i class="fas fa-pause-circle"></i> Pause Auto';
      } else {
        stopAutoRefresh();
        toggleAutoBtn.classList.remove("btn--primary");
        toggleAutoBtn.classList.add("btn--danger");
        toggleAutoBtn.innerHTML = '<i class="fas fa-play-circle"></i> Resume Auto';
      }
    });
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initDashboard);
} else {
  initDashboard();
}
