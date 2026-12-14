import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
    plugins: [react()],
    build: {
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (!id.includes("node_modules")) return undefined;
                    if (id.includes("three")) return "vendor-three";
                    if (id.includes("@firebase/firestore") || id.includes("firebase/firestore")) {
                        return "vendor-firestore";
                    }
                    if (id.includes("firebase") || id.includes("@firebase")) return "vendor-firebase";
                    if (id.includes("@rive-app")) return "vendor-rive";
                    if (id.includes("motion") || id.includes("framer-motion")) return "vendor-motion";
                    if (
                        id.includes("react-markdown") ||
                        id.includes("remark-") ||
                        id.includes("unified") ||
                        id.includes("mdast-") ||
                        id.includes("micromark") ||
                        id.includes("hast-")
                    ) {
                        return "vendor-markdown";
                    }
                    if (id.includes("lucide-react")) return "vendor-icons";
                    if (id.includes("react-dom") || id.includes("react-router") || /[/\\]react[/\\]/.test(id)) {
                        return "vendor-react";
                    }
                    return undefined;
                },
            },
        },
    },
});
