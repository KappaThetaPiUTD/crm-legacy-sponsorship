import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dashboardData } from '../src/data/dashboard.ts'
import * as legacy from '../src/data/mock.ts'

function fixture() {
  return { workspace: { id: '1', semester: legacy.semester, goal: 20000, legacy_snapshot: legacy }, companies: [], followUps: [], sponsorships: [], renewals: [], partnerships: [], members: [], activity: [] }
}

test('imported totals survive without inventing individual records', () => {
  const dashboard = dashboardData(fixture())
  assert.equal(dashboard.stats.received, 11250)
  assert.equal(dashboard.stats.committed, 15750)
  assert.equal(dashboard.stats.allTime, 48650)
  assert.deepEqual(dashboard.pipeline, legacy.pipeline)
})

test('moving a new commitment to received does not double-count committed money', () => {
  const data = fixture()
  data.sponsorships.push({ stage: 'Committed', amount: 250, semester: legacy.semester })
  assert.equal(dashboardData(data).stats.awaiting, 4750)
  assert.equal(dashboardData(data).stats.committed, 16000)
  data.sponsorships[0].stage = 'Received'
  const dashboard = dashboardData(data)
  assert.equal(dashboard.stats.awaiting, 4500)
  assert.equal(dashboard.stats.received, 11500)
  assert.equal(dashboard.stats.committed, 16000)
  assert.equal(dashboard.stats.allTime, 48900)
})

test('changing semesters excludes old semester totals but retains all-time money', () => {
  const data = fixture()
  data.workspace.semester = 'Fall 2026'
  data.sponsorships.push({ stage: 'Received', amount: 250, semester: 'Spring 2026' })
  data.sponsorships.push({ stage: 'Received', amount: 50, semester: 'Fall 2026' })
  const dashboard = dashboardData(data)
  assert.equal(dashboard.stats.received, 50)
  assert.equal(dashboard.stats.allTime, 48950)
  assert.equal(dashboard.pipeline.reduce((total, stage) => total + stage.count, 0), 1)
})

test('empty workspaces and zero goals have finite zero totals', () => {
  const data = fixture()
  data.workspace.legacy_snapshot = null
  data.workspace.goal = 0
  const dashboard = dashboardData(data)
  for (const number of Object.values(dashboard.stats)) assert.equal(number, 0)
})
