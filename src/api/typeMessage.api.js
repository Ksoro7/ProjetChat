import { apiFetch } from "./apiClient";

//Create a new typeMessage
export const createTypeMessage = {
    create(data){
        return apiFetch('typeMessage/create', {
            method: 'POST',
            body: data,
        })
    }
    
}