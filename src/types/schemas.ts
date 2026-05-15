export const schemas = {
  ErrorResponse: {
    type: 'object',
    properties: {
      code: { type: 'string' },
      message: { type: 'string' },
      details: { type: 'object' },
    },
  },

  LoginRequest: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: { type: 'string', format: 'email' },
      password: { type: 'string' },
    },
  },

  LoginResponse: {
    type: 'object',
    properties: {
      token: { type: 'string' },
      user: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          email: { type: 'string' },
          name: { type: 'string' },
          role: { type: 'string' },
        },
      },
    },
  },

  Candidate: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      name: { type: 'string' },
      idCard: { type: 'string' },
      phone: { type: 'string' },
      email: { type: 'string' },
      gender: { type: 'string' },
      education: { type: 'string' },
      workExperience: { type: 'string' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  },

  CreateCandidateRequest: {
    type: 'object',
    required: ['name', 'idCard'],
    properties: {
      name: { type: 'string' },
      idCard: { type: 'string' },
      phone: { type: 'string' },
      email: { type: 'string' },
      gender: { type: 'string' },
      education: { type: 'string' },
      workExperience: { type: 'string' },
    },
  },

  Application: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      candidateId: { type: 'string' },
      channelId: { type: 'string' },
      status: { type: 'string' },
      priority: { type: 'string' },
      riskLevel: { type: 'string' },
      riskTags: { type: 'array', items: { type: 'string' } },
      idempotencyKey: { type: 'string' },
      assignedTo: { type: 'string' },
      submittedAt: { type: 'string', format: 'date-time' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  },

  CreateApplicationRequest: {
    type: 'object',
    required: ['candidateId', 'channelId'],
    properties: {
      candidateId: { type: 'string' },
      channelId: { type: 'string' },
      idempotencyKey: { type: 'string' },
      attachments: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            type: { type: 'string' },
            url: { type: 'string' },
          },
        },
      },
    },
  },

  SubmitApplicationRequest: {
    type: 'object',
    properties: {
      idempotencyKey: { type: 'string' },
    },
  },

  PaginationParams: {
    type: 'object',
    properties: {
      page: { type: 'integer', minimum: 1 },
      limit: { type: 'integer', minimum: 1, maximum: 100 },
      status: { type: 'string' },
      riskLevel: { type: 'string' },
      keyword: { type: 'string' },
    },
  },

  PaginatedApplications: {
    type: 'object',
    properties: {
      items: { type: 'array', items: { $ref: 'Application#' } },
      total: { type: 'integer' },
      page: { type: 'integer' },
      limit: { type: 'integer' },
      totalPages: { type: 'integer' },
    },
  },

  ScreeningResult: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      applicationId: { type: 'string' },
      ruleId: { type: 'string' },
      ruleName: { type: 'string' },
      riskLevel: { type: 'string' },
      riskTags: { type: 'array', items: { type: 'string' } },
      description: { type: 'string' },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },

  ScreeningRule: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      name: { type: 'string' },
      description: { type: 'string' },
      riskLevel: { type: 'string' },
      riskTags: { type: 'array', items: { type: 'string' } },
      isActive: { type: 'boolean' },
    },
  },

  Review: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      applicationId: { type: 'string' },
      reviewerId: { type: 'string' },
      status: { type: 'string' },
      comment: { type: 'string' },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },

  CreateReviewRequest: {
    type: 'object',
    required: ['applicationId', 'status'],
    properties: {
      applicationId: { type: 'string' },
      status: { type: 'string' },
      comment: { type: 'string' },
    },
  },

  BatchReviewRequest: {
    type: 'object',
    required: ['applicationIds', 'status'],
    properties: {
      applicationIds: { type: 'array', items: { type: 'string' } },
      status: { type: 'string' },
      comment: { type: 'string' },
    },
  },

  QueueAssignRequest: {
    type: 'object',
    properties: {
      limit: { type: 'integer' },
    },
  },

  QueueReleaseRequest: {
    type: 'object',
    required: ['applicationId'],
    properties: {
      applicationId: { type: 'string' },
    },
  },

  AuditLog: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      action: { type: 'string' },
      userId: { type: 'string' },
      applicationId: { type: 'string' },
      details: { type: 'object' },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },

  StatisticsResponse: {
    type: 'object',
    properties: {
      totalApplications: { type: 'integer' },
      pendingReview: { type: 'integer' },
      approved: { type: 'integer' },
      rejected: { type: 'integer' },
      byRiskLevel: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            level: { type: 'string' },
            count: { type: 'integer' },
          },
        },
      },
      byChannel: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            channel: { type: 'string' },
            count: { type: 'integer' },
          },
        },
      },
    },
  },

  ExportRequest: {
    type: 'object',
    properties: {
      format: { type: 'string', enum: ['csv', 'json'] },
      status: { type: 'string' },
      startDate: { type: 'string', format: 'date' },
      endDate: { type: 'string', format: 'date' },
    },
  },

  ExportResponse: {
    type: 'object',
    properties: {
      url: { type: 'string' },
      format: { type: 'string' },
      count: { type: 'integer' },
      generatedAt: { type: 'string', format: 'date-time' },
    },
  },
};

export default schemas;
