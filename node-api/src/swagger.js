const swaggerJsdoc = require('swagger-jsdoc');

function adviceOperation(rate) {
  return {
    tags: ['Advice'],
    summary: rate ? 'Rate the advice for an entry' : 'Mark the advice for an entry as opened',
    security: [{ cookieAuth: [] }],
    parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
    requestBody: {
      required: true,
      content: { 'application/json': { schema: {
        type: 'object',
        required: rate ? ['entryId', 'rating'] : ['entryId'],
        properties: {
          entryId: { type: 'integer', minimum: 1 },
          ...(rate ? { rating: { type: 'string', enum: ['up', 'down'] } } : {}),
        },
      } } },
    },
    responses: {
      200: {
        description: 'Current advice state',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Advice' } } },
      },
      400: { description: 'Invalid advice action' },
      404: { description: 'Advice is not assigned to this entry for the current user' },
    },
  };
}

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Affecta API',
      version: '1.0.0',
      description: 'Emotional diary API with NLP analysis and knowledge base',
    },
    components: {
      securitySchemes: {
        cookieAuth: { type: 'apiKey', in: 'cookie', name: 'token' },
      },
      schemas: {
        Entry: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            text: { type: 'string' },
            emotion: { type: 'string', nullable: true, description: 'Final emotion' },
            score: { type: 'number', nullable: true },
            status: { type: 'string', enum: ['pending', 'done'], description: 'Included when getting one entry' },
            confirm: { type: 'string', nullable: true, enum: ['yes', 'own', 'later', null] },
            recommendation: { type: 'string', nullable: true },
            advice: { nullable: true, allOf: [{ $ref: '#/components/schemas/Advice' }] },
            savedGood: { type: 'boolean' },
            tags: { type: 'array', items: { type: 'string' } },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        EmotionResult: {
          type: 'object',
          properties: {
            emotion: { type: 'string' },
            score: { type: 'number' },
          },
        },
        HelpContact: {
          type: 'object',
          required: ['label', 'number', 'href'],
          properties: {
            label: { type: 'string' },
            number: { type: 'string' },
            href: { type: 'string', description: 'Telephone URI' },
          },
        },
        PendingEntry: {
          type: 'object',
          required: ['id', 'guess', 'confidence', 'top3', 'alarm', 'needsChoice'],
          properties: {
            id: { type: 'integer' },
            guess: { type: 'string', nullable: true, description: 'NLP guess, if available' },
            confidence: { type: 'number', nullable: true, minimum: 0, maximum: 1 },
            top3: {
              type: 'array', maxItems: 3, items: { $ref: '#/components/schemas/EmotionResult' },
            },
            alarm: { type: 'boolean', example: false },
            help: { type: 'array', items: { $ref: '#/components/schemas/HelpContact' }, description: 'Present when alarm is true' },
            needsChoice: { type: 'boolean', description: 'True when no guess is available or a measured confidence is below the server threshold' },
          },
        },
        EntryReaction: {
          type: 'object',
          required: ['empathy', 'placeholder', 'advice'],
          properties: {
            empathy: { type: 'string', nullable: true },
            placeholder: { type: 'string', nullable: true },
            advice: { nullable: true, allOf: [{ $ref: '#/components/schemas/Advice' }] },
          },
        },
        Advice: {
          type: 'object',
          required: ['id', 'text', 'opened', 'rating'],
          properties: {
            id: { type: 'string' },
            text: { type: 'string' },
            opened: { type: 'boolean' },
            rating: { type: 'string', nullable: true, enum: ['up', 'down', null] },
          },
        },
      },
    },
    paths: {
      '/auth/register': {
        post: {
          tags: ['Auth'],
          summary: 'Register new user',
          requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['email','password'], properties: { email: { type: 'string' }, password: { type: 'string' }, gender: { type: 'string', nullable: true, enum: ['Мужской', 'Женский', 'Другой', null] } } } } } },
          responses: { 201: { description: 'User created' }, 409: { description: 'Email exists' } },
        },
      },
      '/auth/login': {
        post: {
          tags: ['Auth'],
          summary: 'Login',
          requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['email','password'], properties: { email: { type: 'string' }, password: { type: 'string' } } } } } },
          responses: { 200: { description: 'Logged in, sets cookie' } },
        },
      },
      '/auth/logout': {
        post: { tags: ['Auth'], summary: 'Logout', responses: { 200: { description: 'Logged out' } } },
      },
      '/entries': {
        get: {
          tags: ['Entries'],
          summary: 'Get completed entries (paginated, optional date filter)',
          security: [{ cookieAuth: [] }],
          parameters: [
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
            { name: 'date', in: 'query', schema: { type: 'string', format: 'date' } },
            { name: 'withEmotion', in: 'query', description: 'Only entries with a known final emotion', schema: { type: 'boolean' } },
          ],
          responses: { 200: { description: 'Paginated entries list' } },
        },
        post: {
          tags: ['Entries'],
          summary: 'Create a pending entry and return an emotion guess',
          security: [{ cookieAuth: [] }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: {
              type: 'object', required: ['text'],
              properties: { text: { type: 'string', maxLength: 5000 }, tag: { type: 'string', nullable: true, example: 'работа' } },
            } } },
          },
          responses: {
            201: {
              description: 'Pending entry created. Unavailable NLP does not prevent saving.',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/PendingEntry' } } },
            },
            400: { description: 'Invalid text or tag' },
          },
        },
      },
      '/entries/good': {
        get: {
          tags: ['Entries'],
          summary: 'Get the current user’s collection count and latest saved quote',
          security: [{ cookieAuth: [] }],
          responses: {
            200: {
              description: 'Collection summary',
              content: { 'application/json': { schema: {
                type: 'object',
                properties: { count: { type: 'integer', minimum: 0 }, quote: { type: 'string', nullable: true } },
              } } },
            },
          },
        },
      },
      '/entries/{id}/good': {
        post: {
          tags: ['Entries'],
          summary: 'Save a completed entry to the collection',
          security: [{ cookieAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          responses: {
            200: { description: 'Saved, returns { savedGood: true }' },
            400: { description: 'Invalid entry ID' },
            404: { description: 'No completed entry with this ID for the current user' },
          },
        },
      },
      '/entries/{id}/good-memory': {
        get: {
          tags: ['Entries'],
          summary: 'Get a random saved quote after rating the advice for this entry',
          security: [{ cookieAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          responses: {
            200: {
              description: 'Random quote or null for an empty collection',
              content: { 'application/json': { schema: {
                type: 'object', properties: { quote: { type: 'string', nullable: true } },
              } } },
            },
            400: { description: 'Invalid entry ID' },
            404: { description: 'No eligible entry and rated advice for the current user' },
          },
        },
      },
      '/entries/{id}': {
        get: {
          tags: ['Entries'],
          summary: 'Get single entry',
          security: [{ cookieAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          responses: { 200: { description: 'Entry object' }, 404: { description: 'Not found' } },
        },
        delete: {
          tags: ['Entries'],
          summary: 'Delete entry',
          security: [{ cookieAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          responses: { 200: { description: 'Deleted' }, 404: { description: 'Not found' } },
        },
      },
      '/entries/{id}/confirm': {
        patch: {
          tags: ['Entries'],
          summary: 'Confirm or refine the emotion of an entry',
          security: [{ cookieAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: {
              type: 'object', required: ['confirm'],
              properties: {
                confirm: { type: 'string', enum: ['yes', 'own', 'later'] },
                careShown: { type: 'boolean', description: 'True if the care step was shown before this answer' },
                emotion: {
                  type: 'string', nullable: true, example: 'грусть',
                  description: 'Required for own. When supplied with yes, it must match the NLP guess. Later keeps the current emotion or guess.',
                },
              },
            } } },
          },
          responses: {
            200: {
              description: 'Completed entry. Later returns no reaction.',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/EntryReaction' } } },
            },
            400: { description: 'Invalid confirmation or emotion' },
            404: { description: 'Entry does not belong to this user or does not exist' },
          },
        },
      },
      '/entries/{id}/mood': {
        post: {
          tags: ['Entries'],
          summary: 'Save or replace the mood after a diary response',
          security: [{ cookieAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: {
              type: 'object', required: ['value'],
              properties: {
                value: { type: 'integer', nullable: true, enum: [-1, 0, 1, null], description: 'Null skips the question' },
              },
            } } },
          },
          responses: {
            200: { description: 'Mood saved, returns the submitted value' },
            400: { description: 'Invalid mood value or ID' },
            404: { description: 'No eligible diary response for this user and entry' },
          },
        },
      },
      '/advice/{id}/open': { post: adviceOperation(false) },
      '/advice/{id}/rate': { post: adviceOperation(true) },
      '/stats': {
        get: {
          tags: ['Stats'],
          summary: 'Diary analytics for a period in the user timezone',
          security: [{ cookieAuth: [] }],
          parameters: [
            {
              name: 'period', in: 'query',
              description: 'Current calendar week (Monday to today), current month to date, or all time.',
              schema: { type: 'string', enum: ['week', 'month', 'all'], default: 'week' },
            },
            {
              name: 'tag', in: 'query',
              description: 'Filter every section by tag. Use другое for untagged entries, or omit to include all tags.',
              schema: { type: 'string' },
            },
          ],
          responses: {
            200: {
              description: 'Statistics for completed entries, using their final emotion',
              content: { 'application/json': { schema: {
                type: 'object',
                required: ['summary', 'byEmotion', 'byDay', 'matrix', 'insight'],
                properties: {
                  summary: {
                    type: 'object',
                    properties: {
                      entries: { type: 'integer' },
                      activeDays: { type: 'integer' },
                      streak: { type: 'integer' },
                    },
                  },
                  byEmotion: { type: 'object', additionalProperties: { type: 'integer' } },
                  byDay: {
                    type: 'array',
                    description: 'Week and month include elapsed days without entries. All time includes active days only.',
                    items: {
                      type: 'object',
                      required: ['date', 'entries'],
                      properties: {
                        date: { type: 'string', format: 'date' },
                        entries: { type: 'integer' },
                        emotions: { type: 'object', additionalProperties: { type: 'integer' }, description: 'Week only.' },
                        topEmotions: { type: 'array', maxItems: 3, items: { type: 'string' }, description: 'Month and all time.' },
                        moreEmotions: { type: 'integer', description: 'Number of distinct emotions beyond the top three for this day.' },
                      },
                    },
                  },
                  matrix: {
                    type: 'object',
                    properties: {
                      counts: { type: 'object', additionalProperties: { type: 'object', additionalProperties: { type: 'integer' } } },
                      totals: { type: 'object', additionalProperties: { type: 'integer' } },
                      max: { type: 'integer' },
                    },
                  },
                  insight: {
                    type: 'object',
                    properties: {
                      emotion: { type: 'string', nullable: true },
                      tag: { type: 'string', nullable: true },
                      recommendation: { type: 'string', nullable: true },
                      period: { type: 'string', enum: ['week', 'month', 'all'] },
                    },
                  },
                },
              } } },
            },
            400: { description: 'Invalid period or tag parameter' },
            401: { description: 'Authentication required' },
          },
        },
      },
      '/me/settings': {
        get: {
          tags: ['Profile'],
          summary: 'Get reaction settings, form of address and masked email',
          security: [{ cookieAuth: [] }],
          responses: { 200: { description: 'Current profile settings' }, 401: { description: 'Authentication required' } },
        },
        patch: {
          tags: ['Profile'],
          summary: 'Update selected profile settings',
          security: [{ cookieAuth: [] }],
          requestBody: { content: { 'application/json': { schema: {
            type: 'object', additionalProperties: false,
            properties: {
              response_mode: { type: 'string', enum: ['full', 'calm', 'off'] },
              gender: { type: 'string', nullable: true, enum: ['Мужской', 'Женский', 'Другой', null] },
              reminders: { type: 'object', properties: { enabled: { type: 'boolean' } }, required: ['enabled'] },
            },
          } } } },
          responses: { 200: { description: 'Updated profile settings' }, 400: { description: 'Invalid settings' } },
        },
      },
      '/me/password': {
        patch: {
          tags: ['Profile'],
          summary: 'Change the password using the current password',
          security: [{ cookieAuth: [] }],
          requestBody: { required: true, content: { 'application/json': { schema: {
            type: 'object', required: ['currentPassword', 'newPassword'],
            properties: { currentPassword: { type: 'string', format: 'password' }, newPassword: { type: 'string', format: 'password' } },
          } } } },
          responses: { 204: { description: 'Password changed' }, 403: { description: 'Incorrect current password' } },
        },
      },
      '/me/entries': {
        delete: {
          tags: ['Profile'], summary: 'Delete all diary entries for the current account',
          security: [{ cookieAuth: [] }], responses: { 204: { description: 'Entries deleted' } },
        },
      },
      '/me/account': {
        delete: {
          tags: ['Profile'], summary: 'Permanently delete the current account and its data',
          security: [{ cookieAuth: [] }],
          requestBody: { required: true, content: { 'application/json': { schema: {
            type: 'object', required: ['password'], properties: { password: { type: 'string', format: 'password' } },
          } } } },
          responses: { 204: { description: 'Account deleted' }, 403: { description: 'Incorrect password' } },
        },
      },
      '/stats/week': {
        get: {
          tags: ['Stats'],
          summary: 'Seven diary days with their three most frequent final emotions',
          security: [{ cookieAuth: [] }],
          parameters: [{
            name: 'end', in: 'query',
            description: 'Last day of the range. Defaults to today in the user timezone.',
            schema: { type: 'string', format: 'date' },
          }],
          responses: {
            200: {
              description: 'Seven days in chronological order',
              content: { 'application/json': { schema: {
                type: 'array',
                items: { type: 'object', properties: {
                  date: { type: 'string', format: 'date' },
                  emotions: { type: 'array', maxItems: 3, items: { type: 'string' } },
                  today: { type: 'boolean' },
                } },
              } } },
            },
            400: { description: 'Invalid end date' },
          },
        },
      },
      '/analyze-emotion': {
        post: {
          tags: ['NLP'],
          summary: 'Analyze emotion in text',
          security: [{ cookieAuth: [] }],
          requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['text'], properties: { text: { type: 'string' } } } } } },
          responses: {
            200: { description: 'Top emotion, legacy score, normalized scores for seven emotions, top three ranked emotions, and model name' },
            503: { description: 'NLP service unavailable' },
          },
        },
      },
      '/tags': {
        get: { tags: ['Tags'], summary: 'Get all available tags', responses: { 200: { description: 'Array of tag names' } } },
      },
      '/recommendation': {
        get: {
          tags: ['Knowledge Base'],
          summary: 'Get recommendation from Neo4j knowledge base',
          security: [{ cookieAuth: [] }],
          parameters: [
            { name: 'emotion', in: 'query', required: true, schema: { type: 'string' } },
            { name: 'tags', in: 'query', schema: { type: 'array', items: { type: 'string' } } },
          ],
          responses: { 200: { description: 'Recommendation text' } },
        },
      },
      '/ui-reaction': {
        get: {
          tags: ['Knowledge Base'],
          summary: 'Get UI reaction for emotion from Neo4j',
          parameters: [{ name: 'emotion', in: 'query', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'UI animation/style/color' } },
        },
      },
    },
  },
  apis: [],
};

module.exports = swaggerJsdoc(options);
