import {api} from './apiClient';

export async function addStockExpense(amount, date) {
  return api.post('/stock-expenses', {amount: amount, date: date});
}

export async function getStockExpenseSummary(date) {
  const data = await api.get(`/stock-expenses/summary?date=${encodeURIComponent(date)}`);
  if (!data || typeof data.totalAmount !== 'number') {
    throw new Error('Unexpected response from server (expected a stock expense summary).');
  }
  return data;
}

export async function getStockExpenses(date) {
  const data = await api.get(`/stock-expenses?date=${encodeURIComponent(date)}`);
  if (!Array.isArray(data)) {
    throw new Error('Unexpected response from server (expected a list of stock expenses).');
  }
  return data;
}
