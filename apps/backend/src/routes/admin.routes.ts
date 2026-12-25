import {
  deleteReview,
  deleteStore,
  deleteUser,
  demoteAdmin,
  getGlobalMetrics,
  listAuditLogs,
  listReviews,
  listStores,
  getUserDetails,
  listUsers,
  promoteToAdmin,
  toggleStoreSuspension,
  toggleUserSuspension,
} from "@/controllers/admin.controller";
import {
  adminCreateCategory,
  adminCreateSubcategory,
  adminGenerateDefaultCatalog,
  adminDeleteCategory,
  adminDeleteSubcategory,
  adminListCategories,
  adminUpdateCategory,
  adminUpdateSubcategory,
} from "@/features/catalog/api/category.controller";
import { requireAuth } from "@/middleware/auth.middleware";
import { requireLiveRole } from "@/middleware/liveRole";
import { requireRole } from "@/middleware/rbac";
import { asyncHandler as wrap } from "@/utils/asyncHandler";
import { Router } from "express";

const router = Router();

// The live check re-reads the role, so a demoted admin is locked out at once.
router.use(
  requireAuth,
  requireRole("SYSTEM_ADMIN"),
  requireLiveRole("SYSTEM_ADMIN"),
);
router.get("/metrics", wrap(getGlobalMetrics));
router.get("/users", wrap(listUsers));
router.get("/users/:userId", wrap(getUserDetails));
router.get("/audit-logs", wrap(listAuditLogs));
router.get("/reviews", wrap(listReviews));
router.delete("/reviews/:reviewId", wrap(deleteReview));
router.get("/stores", wrap(listStores));
router.patch("/users/:userId/suspend", wrap(toggleUserSuspension));
router.patch("/stores/:storeId/suspension", wrap(toggleStoreSuspension));
router.patch("/stores/:storeId/suspend", wrap(toggleStoreSuspension));
router.patch("/users/:userId/promote", wrap(promoteToAdmin));
router.patch("/users/:userId/demote", wrap(demoteAdmin));
router.delete("/users/:userId", wrap(deleteUser));
router.delete("/stores/:storeId", wrap(deleteStore));

// Category & subcategory administration (SRS 4.3 / Implementation 4.3).
router.get("/categories", adminListCategories);
router.post("/categories", adminCreateCategory);
router.post("/categories/generate-defaults", adminGenerateDefaultCatalog);
router.patch("/categories/:categoryId", adminUpdateCategory);
router.delete("/categories/:categoryId", adminDeleteCategory);
router.post("/categories/:categoryId/subcategories", adminCreateSubcategory);
router.patch("/subcategories/:subcategoryId", adminUpdateSubcategory);
router.delete("/subcategories/:subcategoryId", adminDeleteSubcategory);

export default router;
