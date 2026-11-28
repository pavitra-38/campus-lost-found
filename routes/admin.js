const express = require("express");
const User = require("../models/User");
const Item = require("../models/Item");
const Claim = require("../models/claim");
const { protect, adminOnly } = require("../middleware/auth");

const router = express.Router();

router.get("/stats", protect, adminOnly, async (req, res) => {
    try {
        const totalUsers = await User.countDocuments();
        const totalItems = await Item.countDocuments();

        const lostItems = await Item.countDocuments({
            type: "lost"
        });

        const foundItems = await Item.countDocuments({
            type: "found"
        });

        const pendingClaims = await Claim.countDocuments({
            status: "pending"
        });

        const approvedClaims = await Claim.countDocuments({
            status: "approved"
        });

        const returnedItems = await Item.countDocuments({
            status: "returned"
        });

        res.json({
            totalUsers,
            totalItems,
            lostItems,
            foundItems,
            pendingClaims,
            approvedClaims,
            returnedItems
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// ADMIN: GET ALL USERS
router.get("/users", protect, adminOnly, async (req, res) => {
    try {
        const users = await User.find().select("-password");
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// ADMIN: MARK ITEM AS RETURNED
router.put("/items/:id/returned", protect, adminOnly, async (req, res) => {
    try {
        const updatedItem = await Item.findByIdAndUpdate(
            req.params.id,
            { status: "returned" },
            { new: true, runValidators: true }
        );

        if (!updatedItem) {
            return res.status(404).json({
                message: "Item not found"
            });
        }

        res.json({
            message: "Item marked as returned",
            item: updatedItem
        });

    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

module.exports = router;
