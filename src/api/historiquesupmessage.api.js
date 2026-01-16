import{apiFetch} from "./apiClient.js";

export const historiqueSupMessageApi={
    create(data){
        return apiFetch('historiqueSuppressionMessage/create',{
            method: 'POST',
            body: data,
        })
    }
}