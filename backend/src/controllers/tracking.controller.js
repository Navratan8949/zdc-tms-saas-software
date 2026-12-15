const LorryReceipt = require("../models/LorryReceipt");
const Trip = require("../models/Trip");
const Company = require("../models/Company");

// @desc    Public Consignment Tracking (by LR number, Booking number, or phone)
// @route   GET /api/v1/tracking/:query
// @access  Public (No Auth required)
exports.trackConsignment = async (req, res, next) => {
  try {
    const rawQuery = (req.params.query || req.query.q || "").trim();

    if (!rawQuery) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid LR / Bilty Number, Trip Number, Booking Number, or Registered Mobile Number.",
      });
    }

    // 1. Search criteria (supports LR, Booking, Trip No., Vehicle No., and Mobile)
    const cleanQuery = rawQuery.replace(/[^a-zA-Z0-9\/\-_]/g, "");
    const upperQuery = cleanQuery.toUpperCase();

    // Priority 1: Exact match on Globally Unique Tracking ID (Valmo/Delhivery-style AWB)
    let matchingLRs = [];
    let matchingTrips = [];
    let matchingTripIds = [];

    if (/^TMS[0-9]{8,12}$/.test(upperQuery)) {
      matchingLRs = await LorryReceipt.find({
        trackingId: upperQuery,
        status: { $ne: "CANCELLED" },
      })
        .populate("companyId", "name email phone logo")
        .populate("branchId", "name branchCode city")
        .populate("tripId", "tripNumber vehicleNumber vehicleType driver status dispatchedAt completedAt deliveryAcknowledgment")
        .limit(1);
    }

    if (matchingLRs.length === 0) {
      matchingTrips = await Trip.find({
        $or: [
          { tripNumber: { $regex: cleanQuery, $options: "i" } },
          { vehicleNumber: { $regex: cleanQuery, $options: "i" } },
        ],
        status: { $ne: "CANCELLED" },
      })
        .populate("companyId", "name email phone logo")
        .sort({ createdAt: -1 })
        .limit(10);

      matchingTripIds = matchingTrips.map((t) => t._id);

      const searchConditions = [
        { trackingId: { $regex: cleanQuery, $options: "i" } },
        { lrNumber: { $regex: cleanQuery, $options: "i" } },
        { bookingNumber: { $regex: cleanQuery, $options: "i" } },
        { "consignor.phone": cleanQuery },
        { "consignee.phone": cleanQuery },
      ];
      if (matchingTripIds.length > 0) {
        searchConditions.push({ tripId: { $in: matchingTripIds } });
      }

      matchingLRs = await LorryReceipt.find({
        $or: searchConditions,
        status: { $ne: "CANCELLED" },
      })
        .populate("companyId", "name email phone logo")
        .populate("branchId", "name branchCode city")
        .populate("tripId", "tripNumber vehicleNumber vehicleType driver status dispatchedAt completedAt deliveryAcknowledgment")
        .sort({ createdAt: -1 })
        .limit(10);
    }

    // Fallback: if Trip No. matched but no LRs are linked to that trip yet, return Trip-level tracking
    if ((!matchingLRs || matchingLRs.length === 0) && matchingTrips.length > 0) {
      const trip = matchingTrips[0];
      const tripOrigin = trip.originCity || trip.branchId?.city || "Origin Hub";
      const tripDest = trip.destinationCity || "Destination Hub";
      const mappedStatus =
        trip.status === "COMPLETED"
          ? "DELIVERED"
          : trip.status || "IN_TRANSIT";

      const tripMilestones = [
        {
          step: 1,
          title: "Trip Manifest Created",
          location: tripOrigin,
          timestamp: trip.createdAt,
          status: "COMPLETED",
          description: `Trip ${trip.tripNumber} assigned to vehicle ${trip.vehicleNumber || "Fleet"} (${trip.vehicleType || "Truck"}).`,
        },
        {
          step: 2,
          title: "Dispatched from Origin Hub",
          location: tripOrigin,
          timestamp: trip.dispatchedAt || null,
          status: ["IN_TRANSIT", "ARRIVED", "COMPLETED"].includes(trip.status)
            ? "COMPLETED"
            : "IN_PROGRESS",
          description: trip.dispatchedAt
            ? `Vehicle ${trip.vehicleNumber || ""} departed from ${tripOrigin}.`
            : "Awaiting dispatch clearance.",
        },
        {
          step: 3,
          title: "In Transit on Highway",
          location: `En route to ${tripDest}`,
          timestamp: trip.dispatchedAt || null,
          status: ["ARRIVED", "COMPLETED"].includes(trip.status)
            ? "COMPLETED"
            : trip.status === "IN_TRANSIT"
            ? "IN_PROGRESS"
            : "PENDING",
          description: `Trip ${trip.tripNumber} moving towards ${tripDest}.`,
        },
        {
          step: 4,
          title: "Arrived & Completed",
          location: tripDest,
          timestamp: trip.completedAt || null,
          status: trip.status === "COMPLETED" ? "COMPLETED" : "PENDING",
          description:
            trip.status === "COMPLETED"
              ? `Trip ${trip.tripNumber} completed at ${tripDest}.`
              : `Awaiting arrival at ${tripDest}.`,
        },
      ];

      return res.status(200).json({
        success: true,
        multiple: false,
        tracking: {
          lrNumber: trip.tripNumber,
          bookingNumber: trip.tripNumber,
          lrDate: trip.dispatchedAt || trip.createdAt,
          loadType: "TRIP",
          originCity: tripOrigin,
          destinationCity: tripDest,
          deliveryAddress: tripDest,
          status: mappedStatus,
          paymentMode: "TRIP",
          consignor: { name: trip.companyId?.name || "Transporter Dispatch", city: tripOrigin },
          consignee: { name: trip.driver?.name || "Driver Assigned", city: tripDest },
          totalPackages: 0,
          totalWeightKg: 0,
          company: trip.companyId,
          branch: trip.branchId,
          vehicle: {
            tripNumber: trip.tripNumber,
            vehicleNumber: trip.vehicleNumber,
            vehicleType: trip.vehicleType,
            driverName: trip.driver?.name,
            driverPhone: trip.driver?.phone,
            status: trip.status,
          },
          milestones: tripMilestones,
        },
      });
    }

    if (!matchingLRs || matchingLRs.length === 0) {
      return res.status(404).json({
        success: false,
        message: `No active consignment or trip found matching "${rawQuery}". Please verify the LR, Trip, or phone number.`,
      });
    }

    // Lazy backfill permanent global trackingId for legacy LRs
    for (const doc of matchingLRs) {
      if (!doc.trackingId) {
        await doc.save();
      }
    }

    // If query matches multiple LRs (e.g. searching by phone number or multi-LR trip)
    if (matchingLRs.length > 1) {
      const summaries = matchingLRs.map((lr) => ({
        trackingId: lr.trackingId || "",
        lrNumber: lr.lrNumber,
        bookingNumber: lr.bookingNumber,
        lrDate: lr.lrDate,
        originCity: lr.originCity,
        destinationCity: lr.destinationCity,
        consignorName: lr.consignor?.name,
        consigneeName: lr.consignee?.name,
        totalPackages: lr.totalPackages,
        status: lr.status,
        companyName: lr.companyId?.name,
      }));

      return res.status(200).json({
        success: true,
        multiple: true,
        count: summaries.length,
        results: summaries,
      });
    }

    // Single consignment full tracking profile
    const lr = matchingLRs[0];
    const trip = lr.tripId;

    // Build timeline milestones
    const milestones = [
      {
        step: 1,
        title: "Consignment Booked & LR Issued",
        location: lr.originCity,
        timestamp: lr.lrDate,
        status: "COMPLETED",
        description: `Bilty ${lr.lrNumber} generated at ${lr.branchId?.name || lr.originCity} hub.`,
      },
      {
        step: 2,
        title: "Loaded on Vehicle",
        location: lr.originCity,
        timestamp: trip?.dispatchedAt || (lr.status !== "GENERATED" ? lr.updatedAt : null),
        status:
          ["LOADED", "IN_TRANSIT", "ARRIVED", "DELIVERED"].includes(lr.status) || trip
            ? "COMPLETED"
            : lr.status === "GENERATED"
            ? "IN_PROGRESS"
            : "PENDING",
        description: trip
          ? `Manifested in vehicle ${trip.vehicleNumber} (${trip.vehicleType || "Truck"}). Trip #${trip.tripNumber}.`
          : "Awaiting loading manifest & vehicle assignment.",
      },
      {
        step: 3,
        title: "In Transit on Highway",
        location: `Highway en route to ${lr.destinationCity}`,
        timestamp: trip?.dispatchedAt || null,
        status:
          ["IN_TRANSIT", "ARRIVED", "DELIVERED"].includes(lr.status) ||
          (trip && ["IN_TRANSIT", "ARRIVED", "COMPLETED"].includes(trip.status))
            ? "COMPLETED"
            : lr.status === "LOADED"
            ? "IN_PROGRESS"
            : "PENDING",
        description: trip?.dispatchedAt
          ? `Vehicle departed from ${lr.originCity}. Traveling towards ${lr.destinationCity}.`
          : "Scheduled for intercity highway transit.",
      },
      {
        step: 4,
        title: "Arrived at Destination Hub",
        location: lr.destinationCity,
        timestamp:
          trip?.status === "ARRIVED"
            ? trip.updatedAt
            : ["ARRIVED", "DELIVERED"].includes(lr.status)
            ? lr.updatedAt
            : null,
        status:
          ["ARRIVED", "DELIVERED"].includes(lr.status) || (trip && trip.status === "ARRIVED")
            ? "COMPLETED"
            : lr.status === "IN_TRANSIT"
            ? "IN_PROGRESS"
            : "PENDING",
        description: ["ARRIVED", "DELIVERED"].includes(lr.status)
          ? `Consignment reached destination hub at ${lr.destinationCity}. Ready for delivery handover.`
          : `Consignment is moving towards ${lr.destinationCity}.`,
      },
      {
        step: 5,
        title: "Delivered & Digital POD Recorded",
        location: lr.deliveryAddress || lr.destinationCity,
        timestamp:
          lr.pod?.deliveredAt ||
          trip?.deliveryAcknowledgment?.deliveredAt ||
          (lr.status === "DELIVERED" ? lr.updatedAt : null),
        status: lr.status === "DELIVERED" ? "COMPLETED" : "PENDING",
        description:
          lr.status === "DELIVERED"
            ? `Handed over to ${lr.pod?.receivedBy || trip?.deliveryAcknowledgment?.receivedBy || lr.consignee?.name || "Consignee"}. Digital POD confirmed.`
            : "Awaiting final delivery acknowledgment from consignee.",
      },
    ];

    // Safe, sanitized tracking payload (no internal costs or margins)
    const trackingData = {
      trackingId: lr.trackingId || "",
      lrNumber: lr.lrNumber,
      bookingNumber: lr.bookingNumber,
      lrDate: lr.lrDate,
      loadType: lr.loadType,
      originCity: lr.originCity,
      destinationCity: lr.destinationCity,
      deliveryAddress: lr.deliveryAddress,
      status: lr.status,
      paymentMode: lr.paymentMode,
      consignor: {
        name: lr.consignor?.name,
        city: lr.consignor?.address?.city || lr.originCity,
      },
      consignee: {
        name: lr.consignee?.name,
        city: lr.consignee?.address?.city || lr.destinationCity,
      },
      cargo: {
        totalPackages: lr.totalPackages,
        totalWeightKg: lr.totalActualWeightKg,
        items: (lr.cargoDetails || []).map((c) => ({
          description: c.description,
          packagingType: c.packagingType,
          quantity: c.quantity,
          weightKg: c.actualWeightKg,
        })),
      },
      vehicle: trip
        ? {
            vehicleNumber: trip.vehicleNumber,
            vehicleType: trip.vehicleType,
            driverName: trip.driver?.name,
          }
        : null,
      pod:
        lr.status === "DELIVERED"
          ? {
              deliveredAt:
                lr.pod?.deliveredAt ||
                trip?.deliveryAcknowledgment?.deliveredAt ||
                lr.updatedAt,
              receivedBy:
                lr.pod?.receivedBy ||
                trip?.deliveryAcknowledgment?.receivedBy ||
                lr.consignee?.name,
              condition:
                lr.pod?.condition ||
                trip?.deliveryAcknowledgment?.condition ||
                "OK",
              receiverSignatureUrl: lr.pod?.receiverSignatureUrl || "",
              podPhotoUrl:
                lr.pod?.podPhotoUrl ||
                trip?.deliveryAcknowledgment?.podUrl ||
                "",
              remarks:
                lr.pod?.remarks ||
                trip?.deliveryAcknowledgment?.receiverRemarks ||
                "",
            }
          : null,
      company: {
        name: lr.companyId?.name,
        email: lr.companyId?.email,
        phone: lr.companyId?.phone,
        logoUrl: lr.companyId?.logo?.url,
      },
      milestones,
    };

    res.status(200).json({
      success: true,
      multiple: false,
      tracking: trackingData,
    });
  } catch (error) {
    next(error);
  }
};

