
const express = require("express");
const si = require("systeminformation");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Store latest network speed
let networkSpeed = {
    download: 0,
    upload: 0
};

// Sample network speed continuously
async function updateNetworkSpeed() {
    try {
        const network = await si.networkStats();

        if (!network || network.length === 0) {
            return;
        }

        const activeNetwork = network[0];

        // First reading can be null, so ignore invalid values
        if (
            Number.isFinite(activeNetwork.rx_sec) &&
            Number.isFinite(activeNetwork.tx_sec) &&
            activeNetwork.rx_sec >= 0 &&
            activeNetwork.tx_sec >= 0
        ) {
            networkSpeed.download =
                Number((activeNetwork.rx_sec / 1024).toFixed(2));

            networkSpeed.upload =
                Number((activeNetwork.tx_sec / 1024).toFixed(2));
        }

    } catch (error) {
        console.error("Network Error:", error.message);
    }
}

// First sample, then every second
updateNetworkSpeed();
setInterval(updateNetworkSpeed, 1000);


// Home route
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});


// Monitoring API
app.get("/api/monitor", async (req, res) => {

    try {
        const cpu = await si.currentLoad();
        const memory = await si.mem();

        res.json({

            status: "success",
            timestamp: new Date(),

            cpu: {
                usage: Number(cpu.currentLoad.toFixed(2))
            },

            ram: {
                total: memory.total,
                used: memory.used,
                free: memory.free,

                usage: Number(
                    ((memory.used / memory.total) * 100).toFixed(2)
                )
            },

            network: {
                download: networkSpeed.download,
                upload: networkSpeed.upload
            }

        });

    } catch (error) {

        console.error("Monitoring Error:", error.message);

        res.status(500).json({
            status: "error",
            message: "Unable to fetch system information"
        });

    }

});


// Start Server
app.listen(PORT, () => {
    console.log(
        `Network Monitor running at http://localhost:${PORT}`
    );
});