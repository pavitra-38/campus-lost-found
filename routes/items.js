const express = require("express");
const Item = require("../models/item");
const { protect, adminOnly } = require("../middleware/auth");
const router = express.Router();
router.get("/", async (req, res) => {
    try {
        const { search, type, category } = req.query;

        const filter = {};

        if (type) filter.type = type;
        if (category) filter.category = category;

        if (search) {
            filter.$or = [
                { title: { $regex: search, $options: "i" } },
                { description: { $regex: search, $options: "i" } },
                { location: { $regex: search, $options: "i" } }
            ];
        }

        const items = await Item.find(filter)
            .populate("reportedBy", "name email")
            .sort({ createdAt: -1 });

        res.status(200).json(items);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});
router.get("/:id", async (req, res) => {
    try {
        const item = await Item.findById(req.params.id)
            .populate("reportedBy", "name email");

        if (!item) {
            return res.status(404).json({
                message: "Item not found"
            });
        }

        res.status(200).json(item);

    } catch (error) {
        res.status(400).json({
            message: "Invalid item ID"
        });
    }
});

// CREATE ITEM
router.post("/", protect, async (req, res) => {
    try {
        const {
            title,
            category,
            description,
            location,
            date,
            type,
            imageUrl
        } = req.body;

        const item = await Item.create({
            title,
            category,
            description,
            location,
            date,
            type,
            imageUrl,
            reportedBy: req.user._id
        });

        res.status(201).json({
            message: "Item reported successfully",
            item
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

// UPDATE ITEM
router.put("/:id", protect, async (req, res) => {
    try {
        const item = await Item.findById(req.params.id);

        if (!item) {
            return res.status(404).json({
                message: "Item not found"
            });
        }

        const isOwner =
            item.reportedBy.toString() === req.user._id.toString();

        if (!isOwner && req.user.role !== "admin") {
            return res.status(403).json({
                message: "You cannot update this item"
            });
        }

        const allowed = [
            "title",
            "category",
            "description",
            "location",
            "date",
            "type",
            "imageUrl"
        ];

        allowed.forEach(field => {
            if (req.body[field] !== undefined) {
                item[field] = req.body[field];
            }
        });

        await item.save();

        res.status(200).json({
            message: "Item updated successfully",
            item
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

// DELETE ITEM
router.delete("/:id", protect, async (req, res) => {
    try {
        const item = await Item.findById(req.params.id);

        if (!item) {
            return res.status(404).json({
                message: "Item not found"
            });
        }

        const isOwner =
            item.reportedBy.toString() === req.user._id.toString();

        if (!isOwner && req.user.role !== "admin") {
            return res.status(403).json({
                message: "You cannot delete this item"
            });
        }

        await item.deleteOne();

        res.status(200).json({
            message: "Item deleted successfully"
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

// ADMIN: DUPLICATE ITEM ALERTS
router.get("/admin/duplicates", protect, adminOnly, async (req, res) => {
    try {
        const items = await Item.find().sort({ createdAt: -1 });

        const duplicates = [];

        for (let i = 0; i < items.length; i++) {
            for (let j = i + 1; j < items.length; j++) {

                const sameTitle =
                    (items[i].title || "").trim().toLowerCase() ===
                    (items[j].title || "").trim().toLowerCase();

                const sameLocation =
                    (items[i].location || "").trim().toLowerCase() ===
                    (items[j].location || "").trim().toLowerCase();

                if (sameTitle && sameLocation) {
                    duplicates.push({
                        firstItem: items[i],
                        secondItem: items[j]
                    });
                }
            }
        }

        res.status(200).json(duplicates);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});
module.exports = router;