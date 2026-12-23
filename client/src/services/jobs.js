export const categories = {
  plumber:'Plumbing', electrician:'Electrical', ac_repair:'AC repair', gas_repair:'Gas repair',
  car_repair:'Car repair', tv_repair:'TV repair', carpenter:'Carpentry', other:'Other'
}
export const errorMessage = error => error.response?.data?.message || 'Could not connect. Please try again.'
