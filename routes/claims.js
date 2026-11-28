const express = require("express");
const Claim = require("../models/claim");
const Item = require("../models/item");
const { protect, adminOnly } = require("../middleware/auth");

const router = express.Router();

router.post("/:itemId", protect, async (req, res) => {
    try {
        const { message } = req.body;

        if (!message || !message.trim()) {
            return res.status(400).json({
                message: "Please provide a message"
            });
        }

        const item = await Item.findById(req.params.itemId);

        if (!item) {
            return res.status(404).json({
                message: "Item not found"
            });
        }

        if (item.status !== "open") {
            return res.status(400).json({
                message: "This item is not available for claiming"
            });
        }

        if (item.reportedBy.toString() === req.user._id.toString()) {
            return res.status(400).json({
                message: "You cannot claim your own report"
            });
        }

        const existingClaim = await Claim.findOne({
            item: item._id,
            claimant: req.user._id
        });

        if (existingClaim) {
            return res.status(409).json({
                message: "You have already submitted a claim"
            });
        }

        const claim = await Claim.create({
            item: item._id,
            claimant: req.user._id,
            message
        });

        res.status(201).json({
            message: "Claim submitted successfully",
            claim
        });

    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// GET MY CLAIMS
router.get("/my/claims", protect, async (req, res) => {
    try {
        const claims = await Claim.find({
            claimant: req.user._id
        })
            .populate("item")
            .sort({ createdAt: -1 });

        res.json(claims);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// ADMIN: GET ALL CLAIMS
router.get("/", protect, adminOnly, async (req, res) => {
    try {
        const claims = await Claim.find()
            .populate("item")
            .populate("claimant", "name email")
            .sort({ createdAt: -1 });

        res.json(claims);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// ADMIN: APPROVE OR REJECT CLAIM
router.put("/:id", protect, adminOnly, async (req, res) => {
    try {
        const { status } = req.body;

        if (!["approved", "rejected"].includes(status)) {
            return res.status(400).json({
                message: "Invalid claim status"
            });
        }

        const claim = await Claim.findById(req.params.id);

        if (!claim) {
            return res.status(404).json({
                message: "Claim not found"
            });
        }

        if (claim.status !== "pending") {
            return res.status(400).json({
                message: "This claim has already been processed"
            });
        }

        const item = await Item.findById(claim.item);

        if (!item) {
            return res.status(404).json({
                message: "Associated item not found"
            });
        }

        if (status === "approved") {
            if (item.status !== "open") {
                return res.status(400).json({
                    message: "Item is no longer available"
                });
            }

            item.status = "claimed";
            await item.save();
        }

        claim.status = status;
        await claim.save();

        res.json({
            message: `Claim ${status} successfully`,
            claim
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;