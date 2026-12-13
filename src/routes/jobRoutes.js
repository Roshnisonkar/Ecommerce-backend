import express from 'express';
import * as jobController from '../controllers/jobController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import uploadResume from '../middleware/uploadResume.js';
import * as jobValidator from '../validators/jobValidator.js';
import * as jobApplicationValidator from '../validators/jobApplicationValidator.js';

const router = express.Router();

// Public
router.get('/', jobController.listJobs);
router.get('/:slug', jobController.getJobBySlug);
router.post(
  '/:id/apply',
  uploadResume.single('resume'),
  validate({ body: jobApplicationValidator.createApplication }),
  jobController.applyToJob
);

// Admin
router.use(protect, restrictTo('admin', 'manager'));

router.get('/admin/list', jobController.adminListJobs);
router.get('/admin/applications', jobController.adminListApplications);

router.post('/', validate({ body: jobValidator.createJob }), jobController.createJob);
router.patch('/:id', validate({ body: jobValidator.updateJob }), jobController.updateJob);
router.patch('/:id/toggle-status', jobController.toggleJobStatus);
router.delete('/:id', jobController.deleteJob);

router.get('/:id/applications', jobController.listApplicationsForJob);
router.patch(
  '/applications/:applicationId/status',
  validate({ body: jobApplicationValidator.updateApplicationStatus }),
  jobController.updateApplicationStatus
);
router.delete('/applications/:applicationId', jobController.deleteApplication);

export default router;
