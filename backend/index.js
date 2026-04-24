const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

app.post("/bfhl", (req, res) => {
    const data = req.body.data || [];

    let valid = [];
    let invalid = [];
    let duplicates = [];
    let seen = new Set();

    // Step 1: Validation
    data.forEach(item => {
        let str = item.trim();

        if (!/^[A-Z]->[A-Z]$/.test(str) || str[0] === str[3]) {
            invalid.push(item);
        } else if (seen.has(str)) {
            if (!duplicates.includes(str)) duplicates.push(str);
        } else {
            seen.add(str);
            valid.push(str);
        }
    });

    // Step 2: Build graph (multi-parent fix)
    let adj = {};
    let childParent = {};
    let childSet = new Set();
    let nodes = new Set();

    valid.forEach(edge => {
        let [p, c] = edge.split("->");

        // multi-parent: keep first only
        if (childParent[c]) return;

        childParent[c] = p;

        if (!adj[p]) adj[p] = [];
        adj[p].push(c);

        nodes.add(p);
        nodes.add(c);
        childSet.add(c);
    });

    // Step 3: Find roots
    let roots = [...nodes].filter(n => !childSet.has(n));

    let hierarchies = [];
    let visitedGlobal = new Set();

    // DFS for cycle detection
    function dfs(node, visited, stack) {
        if (stack.has(node)) return true;
        if (visited.has(node)) return false;

        visited.add(node);
        stack.add(node);

        for (let child of (adj[node] || [])) {
            if (dfs(child, visited, stack)) return true;
        }

        stack.delete(node);
        return false;
    }

    function buildTree(node) {
        let obj = {};
        obj[node] = {};

        for (let child of (adj[node] || [])) {
            Object.assign(obj[node], buildTree(child));
        }

        return obj;
    }

    function depth(node) {
        if (!adj[node] || adj[node].length === 0) return 1;
        return 1 + Math.max(...adj[node].map(depth));
    }

    // Step 4: Process roots
    roots.forEach(root => {
        let visited = new Set();
        let stack = new Set();

        let hasCycle = dfs(root, visited, stack);

        if (hasCycle) {
            hierarchies.push({
                root,
                tree: {},
                has_cycle: true
            });
        } else {
            hierarchies.push({
                root,
                tree: buildTree(root),
                depth: depth(root)
            });
        }

        visited.forEach(v => visitedGlobal.add(v));
    });

    // Step 5: Handle pure cycles (no roots)
    if (roots.length === 0 && nodes.size > 0) {
        let root = [...nodes].sort()[0];

        hierarchies.push({
            root,
            tree: {},
            has_cycle: true
        });
    }

    // Step 6: Summary
    let totalTrees = hierarchies.filter(h => !h.has_cycle).length;
    let totalCycles = hierarchies.filter(h => h.has_cycle).length;

    let largestRoot = "";
    let maxDepth = -1;

    hierarchies.forEach(h => {
        if (!h.has_cycle) {
            if (
                h.depth > maxDepth ||
                (h.depth === maxDepth && h.root < largestRoot)
            ) {
                maxDepth = h.depth;
                largestRoot = h.root;
            }
        }
    });

    res.json({
        user_id: "piyali_choudhury",
        email_id: "pc8145@srmist.edu.in",
        college_roll_number: "RA2311003010024",
        hierarchies,
        invalid_entries: invalid,
        duplicate_edges: duplicates,
        summary: {
            total_trees: totalTrees,
            total_cycles: totalCycles,
            largest_tree_root: largestRoot
        }
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Server running on port " + PORT));